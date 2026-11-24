// 1부 개념편 영상 모드: 1–10장을 내레이션 길이에 맞춰 자동으로 넘긴다.
// 주소 예: /video.html?from=1&to=10   녹화용: /video.html?record=1 (조작 막대 숨김, window.__video로 제어)
// 단계 길이 = 내레이션 글자 수 ÷ 초당 글자 수(rate, 기본 6.2) + 쉼(pause, 기본 1.4초), 최소 5초.
import { slides, renderDeck } from './deck.js';
import { NARRATION, CHAPTERS } from './video-script.js';

const params = new URLSearchParams(location.search);
const num = (key, fallback) => {
  const value = Number(params.get(key));
  return Number.isFinite(value) && value > 0 ? value : fallback;
};
const from = Math.max(1, Math.floor(num('from', 1)));
const to = Math.min(slides.length, Math.floor(num('to', 10)));
const rate = num('rate', 6.2);
const pause = num('pause', 1.4);
const record = params.has('record');
if (record) document.documentElement.classList.add('is-record');
// clean=1: 유튜브 녹화용. 발표용 자막·진행선·도크를 숨기고 아래 18%를 비운다(자막은 합성 때 굽는다).
if (params.has('clean')) document.documentElement.classList.add('is-clean');

const stage = document.getElementById('video-stage');
const hudTime = document.getElementById('video-time');
const hudNow = document.getElementById('video-now');

// ── 시간표 ───────────────────────────────────────────
const timeline = [];
let clock = 0;
for (let slide = from; slide <= to; slide += 1) {
  slides[slide - 1].steps.forEach((beat, step) => {
    const text = NARRATION[slide]?.[step] ?? beat.detail;
    const letters = text.replace(/\s/g, '').length;
    const duration = Math.max(5, letters / rate + pause);
    timeline.push({ slide, step, text, start: clock, end: clock + duration });
    clock += duration;
  });
}
const total = clock;

// ── 화면 ────────────────────────────────────────────
function fit() {
  if (record) return;
  const box = document.querySelector('.video-viewport').getBoundingClientRect();
  stage.style.setProperty('--fit', Math.min(box.width / 1920, box.height / 1080));
}
addEventListener('resize', fit);
fit();

let index = -1;
function show(i) {
  index = Math.max(0, Math.min(timeline.length - 1, i));
  const cue = timeline[index];
  renderDeck(stage, { slide: cue.slide, step: cue.step });
  hudNow.textContent = `${cue.slide}장 ${cue.step + 1}단계 · ${cue.text}`;
  updateTime(cue.start);
}

const pad = (n) => String(Math.floor(n)).padStart(2, '0');
const mmss = (t) => `${pad(t / 60)}:${pad(t % 60)}`;
function updateTime(t) { hudTime.textContent = `${mmss(t)} / ${mmss(total)}`; }

// ── 재생 ────────────────────────────────────────────
let playing = false;
let startedAt = 0;
let offset = 0;
let frame = 0;
let finish;
const done = new Promise((resolve) => { finish = resolve; });

function tick() {
  const t = offset + (performance.now() - startedAt) / 1000;
  updateTime(Math.min(t, total));
  if (t >= total) {
    playing = false;
    finish(total);
    return;
  }
  const next = timeline.findIndex((cue) => t >= cue.start && t < cue.end);
  if (next !== index) show(next);
  frame = requestAnimationFrame(tick);
}
function play() {
  if (playing) return;
  playing = true;
  offset = index >= 0 ? timeline[index].start : 0;
  startedAt = performance.now();
  if (index < 0) show(0);
  frame = requestAnimationFrame(tick);
  playButton.textContent = '일시정지';
}
function pauseIt() {
  playing = false;
  cancelAnimationFrame(frame);
  playButton.textContent = '재생';
}

// ── 자막과 챕터 ───────────────────────────────────────
const srtTime = (t) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor(ms / 60_000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)},${String(ms % 1000).padStart(3, '0')}`;
};
// 문장 단위로 나누고, 글자 수에 비례해 단계 시간을 나눠 준다(끝의 쉼은 빼고).
export function buildSrt() {
  const rows = [];
  for (const cue of timeline) {
    const sentences = cue.text.match(/[^.?!”]+[.?!”]+|[^.?!”]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [cue.text];
    const speak = cue.end - cue.start - pause;
    const sizes = sentences.map((s) => s.replace(/\s/g, '').length);
    const sum = sizes.reduce((a, b) => a + b, 0) || 1;
    let t = cue.start;
    sentences.forEach((sentence, k) => {
      const length = speak * (sizes[k] / sum);
      rows.push(`${rows.length + 1}\n${srtTime(t)} --> ${srtTime(t + length)}\n${sentence}\n`);
      t += length;
    });
  }
  return rows.join('\n');
}
export function buildChapters() {
  return timeline.filter((cue) => cue.step === 0)
    .map((cue) => `${Math.floor(cue.start / 60)}:${pad(cue.start % 60)} ${CHAPTERS[cue.slide] ?? slides[cue.slide - 1].title}`)
    .join('\n');
}

const playButton = document.querySelector('[data-act="play"]');
document.getElementById('video-hud').addEventListener('click', async (event) => {
  const act = event.target.closest('[data-act]')?.dataset.act;
  if (act === 'play') (playing ? pauseIt() : play());
  if (act === 'prev') { pauseIt(); show(index - 1); }
  if (act === 'next') { pauseIt(); show(index + 1); }
  if (act === 'srt') {
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([buildSrt()], { type: 'text/plain' })),
      download: `바이브코딩_개념편_${from}-${to}장.srt`
    });
    link.click();
    URL.revokeObjectURL(link.href);
  }
  if (act === 'chapters') {
    await navigator.clipboard?.writeText(buildChapters());
    hudNow.textContent = '유튜브 챕터를 복사했습니다.';
  }
});
addEventListener('keydown', (event) => {
  if (event.key === ' ') { event.preventDefault(); playing ? pauseIt() : play(); }
  if (event.key === 'ArrowRight') { pauseIt(); show(index + 1); }
  if (event.key === 'ArrowLeft') { pauseIt(); show(index - 1); }
});

show(0);
// 녹화 도구가 쓰는 손잡이: await __video.start() → 재생, await __video.done → 끝
window.__video = { timeline, total, start: () => { play(); return done; }, done, buildSrt, buildChapters, show };
