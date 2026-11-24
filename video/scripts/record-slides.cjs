#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { finished } = require('node:stream/promises');
const { parseArgs } = require('node:util');

const ROOT = path.resolve(__dirname, '../..');
const FPS = 30;
const SIZE = { width: 1920, height: 1080 };
const { values } = parseArgs({ options: {
  only: { type: 'string' },
  url: { type: 'string', default: 'http://127.0.0.1:8787' },
  estimate: { type: 'boolean' },
} });
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
  ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/homebrew/lib/node_modules/playwright'));
}

const read = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'video', name), 'utf8'));
const segments = read('segments.json');
const timing = !values.estimate && fs.existsSync(path.join(ROOT, 'video/timing.json')) ? read('timing.json') : {};
const selected = values.only ? new Set(values.only.split(',')) : null;
const output = path.join(ROOT, 'video/out/seg');
if (selected) {
  for (const id of selected) {
    if (!segments.some(segment => segment.id === id)) throw new Error('Unknown segment: ' + id);
  }
}

function recordingGroups() {
  const groups = [];
  let previous;
  for (const segment of segments) {
    if (segment.source.type !== 'slide' || (selected && !selected.has(segment.id))) {
      previous = null;
      continue;
    }
    if (!/^[\w-]+$/.test(segment.id)) throw new Error('Invalid segment id: ' + segment.id);
    const { slide, step } = segment.source;
    if (previous?.source.slide === slide && (previous.source.step === step || previous.source.step + 1 === step)) {
      groups.at(-1).push(segment);
    } else {
      groups.push([segment]);
    }
    previous = segment;
  }
  return groups;
}

async function encode(segment, frames, count) {
  const file = path.join(output, segment.id + '.mp4');
  const temp = file + '.tmp.mp4';
  const ffmpeg = spawn('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '4', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', temp],
  { stdio: ['pipe', 'ignore', 'inherit'] });
  const exited = once(ffmpeg, 'exit');
  const piped = finished(ffmpeg.stdin);
  piped.catch(() => {});
  try {
    let index = 0;
    for (let n = 0; n < count; n++) {
      while (index + 1 < frames.length && frames[index + 1].time <= n / FPS + .001) index++;
      if (!ffmpeg.stdin.write(frames[index].jpeg)) await once(ffmpeg.stdin, 'drain');
    }
    ffmpeg.stdin.end();
    await piped;
    const [code] = await exited;
    if (code !== 0) throw new Error('ffmpeg exited with ' + code);
    fs.renameSync(temp, file);
  } catch (error) {
    ffmpeg.kill();
    await exited;
    fs.rmSync(temp, { force: true });
    throw error;
  }
  console.log(segment.id + ' ' + count + ' frames (' + frames.length + ' browser samples)');
}

async function recordGroup(page, session, group, takeFrames) {
  const url = new URL('/video.html?record=1&clean=1&from=1&to=10', values.url);
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.__video?.show === 'function');
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const stage = document.querySelector('#video-stage').getBoundingClientRect();
    return [stage.x, stage.y, stage.width, stage.height,
      getComputedStyle(document.querySelector('#video-hud')).display,
      document.documentElement.classList.contains('is-clean')];
  });
  if (layout.join(',') !== '0,0,1920,1080,none,true') throw new Error('Unexpected video mode layout: ' + layout);
  // Start capturing only after the clean CSS is applied. Otherwise the last
  // navigation frame (with the HUD) can be delivered in the same millisecond as show().
  await session.send('Page.startScreencast', {
    format: 'jpeg', quality: 94, maxWidth: SIZE.width, maxHeight: SIZE.height,
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
    requestAnimationFrame(resolve))));
  const recordings = [];
  takeFrames();
  for (const segment of group) {
    const { slide, step } = segment.source;
    const duration = timing[segment.id]?.duration ?? Array.from(segment.text).length / 9.6;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid duration: ' + segment.id);
    const count = Math.round(duration * FPS + 24);
    const start = await page.evaluate(({ slide, step }) => {
      const i = (slide - 1) * 3 + step - 1;
      const item = window.__video.timeline[i];
      if (item?.slide !== slide || item.step !== step - 1) {
        throw new Error('Slide index mismatch: ' + i);
      }
      const start = (performance.timeOrigin + performance.now()) / 1000;
      window.__video.show(i);
      return start;
    }, { slide, step });
    await page.waitForTimeout(1000 * count / FPS);
    const frames = takeFrames().filter(frame => frame.time >= start && frame.time < start + count / FPS)
      .map(frame => ({ ...frame, time: frame.time - start }));
    if (!frames.length) throw new Error('No browser frames for ' + segment.id);
    const active = await page.locator('#video-now').textContent();
    if (!active.startsWith(slide + '장 ' + step + '단계')) throw new Error('Wrong visible slide for ' + segment.id);
    const media = await page.locator('.vd-scene-loop video').evaluateAll(nodes =>
      nodes.map(video => ({ file: video.currentSrc.split('/').pop(), time: video.currentTime,
        length: video.duration, status: video.readyState, playing: !video.paused })));
    console.log(segment.id, slide + '.' + step, 'motion samples', frames.length,
      'first', frames[0].time.toFixed(3), 'last', frames.at(-1).time.toFixed(3), JSON.stringify(media));
    recordings.push({ segment, frames, count });
  }
  return recordings;
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--window-size=1920,1200', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling'],
  });
  try {
    const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    const session = await page.context().newCDPSession(page);
    page.on('pageerror', error => console.error('Page error:', error.message));
    page.on('response', response => {
      if (response.status() >= 400) console.error(response.status(), response.url());
    });
    page.on('requestfailed', request => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') {
        console.error('Request failed:', request.url(), request.failure()?.errorText);
      }
    });
    await session.send('Emulation.setVisibleSize', SIZE);
    let frames = [];
    let capturing = false;
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      if (capturing) frames.push({ time: metadata.timestamp, jpeg: Buffer.from(data, 'base64') });
    });
    const takeFrames = () => {
      const result = frames;
      frames = [];
      capturing = true;
      return result;
    };
    for (const group of recordingGroups()) {
      let recordings;
      try {
        recordings = await recordGroup(page, session, group, takeFrames);
      } finally {
        await session.send('Page.stopScreencast');
        capturing = false;
        frames = [];
      }
      for (const { segment, frames, count } of recordings) await encode(segment, frames, count);
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
