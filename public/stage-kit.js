import { renderUrlQr } from './join-qr.js';
import { PRACTICE_TEMPLATES, ROULETTE_EXAMPLE, TEMPLATE_GROUPS } from './practice-templates.js';
import { mountRoulette } from './roulette.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const printing = matchMedia('print');
const still = () => reduce.matches || printing.matches;
const assetKey = /^[a-z0-9][a-z0-9-]*$/;
const placement = new Set(['bottom-right', 'bottom-left', 'top-right', 'top-left', 'center']);
const existingPlates = new Set(['blocks', 'classroom', 'colleagues', 'stage', 'student', 'toolkit']);
const actorRuns = new WeakMap();
const clipLoads = new Map();
const chats = new WeakMap();
const mockCues = new WeakMap();
const demoOrigin = 'https://vibecoding.alluser.kr';
const demoOrder = ['3모둠', '1모둠', '4모둠', '2모둠'];

function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function number(value, fallback, low = 0, high = Infinity) {
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
}

function place(node, anchor) {
  if (placement.has(anchor)) {
    node.dataset.anchor = anchor;
  } else if (anchor && typeof anchor === 'object') {
    node.dataset.anchor = 'point';
    node.style.setProperty('--sk-x', number(anchor.x, 76, 0, 100) + '%');
    node.style.setProperty('--sk-y', number(anchor.y, 77, 0, 100) + '%');
  } else {
    node.dataset.anchor = 'bottom-right';
  }
}

function artSource(key, prefix, suffix, temporary = false) {
  if (!assetKey.test(key)) return '';
  return '/art/' + (temporary ? '_temp/' : '') + prefix + key + suffix;
}

function artImage(className, src) {
  const image = el('img', className);
  image.alt = '';
  image.draggable = false;
  image.addEventListener('load', () => image.classList.add('is-loaded'));
  image.addEventListener('error', () => image.classList.remove('is-loaded'));
  if (src) image.src = src;
  return image;
}

/** Return a decorative plate for a positioned stage. Sizes and anchor coordinates are percentages. */
export function plate(key, { anchor, ink = 0.68, size = 48 } = {}) {
  const node = el('div', 'sk-plate');
  node.setAttribute('aria-hidden', 'true');
  place(node, anchor);
  node.style.setProperty('--sk-ink', number(ink, 0.68, 0, 1));
  node.style.setProperty('--sk-size', number(size, 48, 35, 60) + '%');
  const prefix = existingPlates.has(key) ? 'workshop-plate-' : 'plate-';
  const image = artImage('sk-plate-image', artSource(key, prefix, '.webp'));
  node.append(image);
  return node;
}

/** Return a sprite. A duration of zero holds the idle pose. Cue times are milliseconds. */
export function character(name, { start = 0, duration = 1500, settle = name, at, temporary = false, still = false } = {}) {
  const node = el('span', 'sk-character');
  node.setAttribute('aria-hidden', 'true');
  node.dataset.skCharacter = name;
  node.dataset.start = number(start, 0);
  node.dataset.duration = number(duration, 1500);
  node.dataset.clip = artSource(name, 'character-', '.gif', temporary);
  node.dataset.pose = still ? 'settled' : 'idle';
  // still: 움직이지 않고 그 자세의 멈춘 그림(character-<name>.webp)만 보인다.
  if (still) { node.dataset.still = '1'; node.dataset.duration = 0; node.dataset.clip = ''; }
  place(node, at);
  node.style.setProperty('--sk-actor-size', number(at?.width, 19, 1, 100) + '%');
  node.append(
    artImage('sk-character-idle', artSource(name, 'character-', '-idle.webp', temporary)),
    artImage('sk-character-settled', artSource(settle, 'character-', '.webp', temporary)),
    artImage('sk-character-action')
  );
  return node;
}

function actorsIn(root) {
  const selector = '[data-sk-character]';
  const actors = [...root.querySelectorAll(selector)];
  if (root.matches?.(selector)) actors.unshift(root);
  return actors;
}

function loadClip(path) {
  if (!clipLoads.has(path)) {
    const blob = fetch(path).then(response => {
      if (!response.ok) throw new Error('캐릭터 그림을 불러오지 못했습니다.');
      return response.blob();
    }).catch(() => {
      clipLoads.delete(path);
      return null;
    });
    clipLoads.set(path, blob);
  }
  return clipLoads.get(path);
}

export function finishCharacters(root) {
  for (const actor of actorsIn(root)) {
    actorRuns.get(actor)?.();
    actor.dataset.pose = actor.dataset.still || Number(actor.dataset.duration) ? 'settled' : 'idle';
  }
}

export function playCharacters(root) {
  if (still()) {
    finishCharacters(root);
    return;
  }
  for (const actor of actorsIn(root)) {
    actorRuns.get(actor)?.();
    if (actor.dataset.still) continue;
    actor.dataset.pose = 'idle';
    const { clip, start, duration } = actor.dataset;
    if (!clip || !Number(duration)) continue;
    const action = actor.querySelector('.sk-character-action');
    const blob = loadClip(clip);
    let objectUrl;
    let ended = false;
    const stop = () => {
      ended = true;
      clearTimeout(beginTimer);
      clearTimeout(endTimer);
      action.classList.remove('is-loaded');
      action.removeAttribute('src');
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      actorRuns.delete(actor);
    };
    const beginTimer = setTimeout(async () => {
      const loaded = await blob;
      if (ended || !loaded || !actor.isConnected || still()) return;
      objectUrl = URL.createObjectURL(loaded);
      action.src = objectUrl;
      actor.dataset.pose = 'action';
    }, Number(start));
    const endTimer = setTimeout(() => {
      stop();
      actor.dataset.pose = 'settled';
    }, Number(start) + Number(duration));
    actorRuns.set(actor, stop);
  }
}

const consonants = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const firstVowel = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 };
const firstFinal = { 3: 1, 5: 4, 6: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 18: 17 };

function typingForms(char) {
  const code = char.codePointAt(0) - 0xac00;
  if (code < 0 || code > 11171) return [char];
  const base = code - code % 28;
  const vowel = Math.floor(base / 28) % 21;
  const end = code % 28;
  const forms = [consonants[Math.floor(base / 588)]];
  if (vowel in firstVowel) forms.push(String.fromCharCode(0xac00 + base + (firstVowel[vowel] - vowel) * 28));
  if (end) forms.push(String.fromCharCode(0xac00 + base));
  if (end in firstFinal) forms.push(String.fromCharCode(0xac00 + base + firstFinal[end]));
  forms.push(char);
  return forms;
}

function typedLine(text, compose, duration, emphasis = []) {
  const chars = Array.from(text);
  const forms = chars.map(char => compose ? typingForms(char) : [char]);
  const ranges = emphasis.flatMap(phrase => {
    const at = text.indexOf(phrase);
    return phrase && at >= 0 ? [[at, at + phrase.length]] : [];
  }).sort(([a], [b]) => a - b);
  const line = el('span', 'sk-type-line');
  const fullText = el('span', 'sk-sr-only', text);
  const visual = el('span', 'sk-type-visual');
  visual.setAttribute('aria-hidden', 'true');
  const seen = el('span');
  const composing = el('span', 'sk-type-composing');
  const caret = el('span', 'sk-type-caret');
  const rest = el('span', 'sk-type-rest');
  visual.append(seen, composing, caret, rest);
  line.append(visual, fullText);

  function paintSeen(copy) {
    if (!ranges.length) {
      seen.textContent = copy;
      return;
    }
    seen.replaceChildren();
    let offset = 0;
    for (const [from, to] of ranges) {
      if (from >= copy.length) break;
      if (from < offset) continue;
      seen.append(copy.slice(offset, from), el('mark', 'sk-prompt-edit', copy.slice(from, to)));
      offset = to;
    }
    seen.append(copy.slice(offset));
  }

  function paint(progress) {
    const position = progress * chars.length;
    const index = Math.floor(position);
    const partial = forms[index];
    const form = partial?.[Math.floor((position - index) * (partial?.length ?? 1))];
    const combining = partial?.length > 1;
    const showComposition = combining && form !== chars[index];
    paintSeen(chars.slice(0, index + Number(combining && !showComposition)).join(''));
    composing.textContent = showComposition ? chars[index] : '';
    composing.dataset.letter = showComposition ? form : '';
    rest.textContent = chars.slice(index + Number(combining)).join('');
  }

  return { line, paint, duration };
}

/**
 * Render teacher and AI messages in a dedicated host. The returned controls
 * let the slide's existing Next and Replay handlers finish or restart typing.
 */
export function typeChat(root, messages) {
  chats.get(root)?.finish();
  const items = messages.map(({ role, text, speaker }) => {
    const teacher = role === 'teacher' || role === 'user';
    const copy = String(text ?? '');
    const duration = number(Array.from(copy).length * (teacher ? 52 : 24), 0, 420, 4800);
    const typing = typedLine(copy, teacher, duration);
    const bubble = el('div', 'sk-bubble');
    bubble.dataset.role = teacher ? 'teacher' : 'assistant';
    bubble.append(el('strong', 'sk-bubble-speaker', speaker ?? (teacher ? '선생님' : 'AI')), typing.line);
    return { ...typing, bubble };
  });
  root.classList.add('sk-chat');
  root.replaceChildren(...items.map(item => item.bubble));

  let frame = 0;
  let playing = false;
  let opened = 0;
  let firstFrame;
  let start = 0;

  function finish() {
    const interrupted = playing;
    playing = false;
    cancelAnimationFrame(frame);
    reduce.removeEventListener('change', onPreference);
    window.removeEventListener('beforeprint', finish);
    for (const item of items) {
      item.bubble.removeAttribute('data-waiting');
      item.line.removeAttribute('data-typing');
      item.paint(1);
    }
    return interrupted;
  }

  function onPreference(event) {
    if (event.matches) finish();
  }

  function tick(now) {
    if (!root.isConnected) {
      finish();
      return;
    }
    firstFrame ??= now;
    const item = items[opened];
    const elapsed = now - firstFrame - start;
    if (elapsed >= 0) {
      item.bubble.removeAttribute('data-waiting');
      item.line.setAttribute('data-typing', '');
      item.paint(Math.min(1, elapsed / item.duration));
      if (elapsed >= item.duration) {
        item.line.removeAttribute('data-typing');
        opened += 1;
        start += item.duration + 380;
      }
    }
    if (opened < items.length) frame = requestAnimationFrame(tick);
    else finish();
  }

  function replay() {
    finish();
    if (!items.length || still()) return false;
    playing = true;
    opened = 0;
    start = 0;
    firstFrame = undefined;
    for (const item of items) {
      item.bubble.setAttribute('data-waiting', '');
      item.paint(0);
    }
    reduce.addEventListener('change', onPreference);
    window.addEventListener('beforeprint', finish);
    frame = requestAnimationFrame(tick);
    return true;
  }

  const controls = { finish, replay, get playing() { return playing; } };
  chats.set(root, controls);
  replay();
  return controls;
}

function button(text, tone = '') {
  const node = el('button', 'sk-button' + (tone ? ' sk-button--' + tone : ''), text);
  node.type = 'button';
  return node;
}

function mockWindow(title) {
  const frame = el('section', 'sk-mock');
  frame.setAttribute('aria-label', title);
  frame.appendChild(el('h3', 'sk-mock-title', title));
  return frame;
}

// Locate the cursor in percentages so it follows the same path when the slide is scaled.
function cue(frame, target, typing) {
  if (still()) return;
  if (typing) typing.paint(0);
  let frameRequest;
  let cursor;
  const finish = () => {
    cancelAnimationFrame(frameRequest);
    typing?.paint(1);
    typing?.line.removeAttribute('data-typing');
    cursor?.remove();
    target.classList.remove('sk-click-target');
    mockCues.delete(frame);
  };
  mockCues.set(frame, finish);
  frameRequest = requestAnimationFrame(() => {
    if (!frame.isConnected || still()) {
      finish();
      return;
    }
    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      finish();
      return;
    }
    const box = target.getBoundingClientRect();
    const x = (box.left + box.width * 0.68 - rect.left) / rect.width * 100;
    const y = (box.top + box.height * 0.64 - rect.top) / rect.height * 100;
    cursor = el('span', 'sk-cursor');
    cursor.setAttribute('aria-hidden', 'true');
    const ripple = el('span', 'sk-ripple');
    cursor.append(ripple);
    cursor.style.left = x + '%';
    cursor.style.top = y + '%';
    cursor.style.setProperty('--sk-from-x', (x > 60 ? -140 : 140) + '%');
    frame.append(cursor);
    target.classList.add('sk-click-target');
    typing?.line.setAttribute('data-typing', '');

    let first;
    const animate = now => {
      first ??= now;
      const elapsed = now - first;
      const progress = Math.min(1, Math.max(0, elapsed - 510) / (typing?.duration ?? 1));
      typing?.paint(progress);
      if (!frame.isConnected || still() || (progress === 1 && elapsed >= 930)) finish();
      else frameRequest = requestAnimationFrame(animate);
    };
    frameRequest = requestAnimationFrame(animate);
  });
}

export function finishMockCues(root) {
  let completed = false;
  const frames = [...root.querySelectorAll('.sk-mock')];
  if (root.matches('.sk-mock')) frames.unshift(root);
  for (const frame of frames) {
    const finish = mockCues.get(frame);
    if (!finish) continue;
    finish();
    completed = true;
  }
  return completed;
}

const codeSamples = {
  HTML: '<h1>우리 반 발표 순서</h1>\n<button id="draw">순서 뽑기</button>\n<ol id="order"></ol>',
  CSS: '#order {\n  color: #15584d;\n  font-size: 2rem;\n}',
  JS: 'draw.onclick = () => {\n  order.replaceChildren(...shuffle(groups).map(makeRow));\n};'
};

function previewTabs(panel, template, tab, codeTab, example) {
  const tabs = el('div', 'sk-tabs');
  tabs.setAttribute('aria-label', '만든 앱 보기');
  const run = button('실행 화면', 'tab');
  const code = button('코드 보기', 'tab');
  const result = el('div', 'sk-result');
  tabs.append(run, code);
  panel.append(tabs, result);
  const runView = el('div', 'sk-roulette');
  const isRoulette = template.id === 'presentation-order';
  if (isRoulette) {
    const order = example.entries.length === demoOrder.length
      ? demoOrder.map(group => example.entries[ROULETTE_EXAMPLE.entries.indexOf(group)])
      : [...example.entries];
    const run = { roster: example.entries.join('\n'), order, index: 0 };
    mountRoulette(runView, example, run, el);
  } else {
    runView.append(el('h4', '', template.chip), el('p', '', template.summary));
  }

  const codeView = el('div', 'sk-code-view');
  const codeChoices = el('div', 'sk-tabs sk-tabs--code');
  const pre = el('pre', 'sk-code');
  const source = el('code');
  pre.append(source);
  codeView.append(codeChoices, pre);
  const choices = Object.keys(codeSamples).map(name => {
    const option = button(name, 'tab');
    option.addEventListener('click', () => selectCode(name));
    codeChoices.append(option);
    return [name, option];
  });
  function selectCode(name) {
    for (const [key, option] of choices) option.setAttribute('aria-pressed', String(key === name));
    source.textContent = isRoulette ? codeSamples[name] : {
      HTML: '<h1>' + template.chip + '</h1>\n<p>' + template.summary + '</p>',
      CSS: 'h1 { color: #15584d; }',
      JS: 'const title = document.querySelector("h1").textContent;'
    }[name];
  }
  function select(showCode) {
    run.setAttribute('aria-pressed', String(!showCode));
    code.setAttribute('aria-pressed', String(showCode));
    result.replaceChildren(showCode ? codeView : runView);
  }
  run.addEventListener('click', () => select(false));
  code.addEventListener('click', () => select(true));
  selectCode(Object.hasOwn(codeSamples, codeTab) ? codeTab : 'HTML');
  select(tab === 'code');
  return tab === 'code' ? code : run;
}

function selectedTemplate(templateId) {
  return PRACTICE_TEMPLATES.find(template => template.id === templateId) ?? PRACTICE_TEMPLATES[0];
}

/** 0: template cards, 1: prompt, 2: send, 3: result. */
export function practiceMock({ step = 0, templateId, prompt, tab = 'run', codeTab, roulette = ROULETTE_EXAMPLE, emphasis } = {}) {
  const phase = Math.trunc(number(step, 0, 0, 3));
  const template = selectedTemplate(templateId);
  const frame = mockWindow('내 실습');
  const panes = el('div', 'sk-practice');
  const chatPane = el('div', 'sk-practice-chat');
  const runPane = el('div', 'sk-practice-run');
  panes.append(chatPane, runPane);
  frame.append(panes);

  const picker = el('div', 'sk-template-groups');
  let picked;
  for (const group of TEMPLATE_GROUPS) {
    const list = el('section', 'sk-template-group');
    list.append(el('h4', '', group.title));
    for (const entry of PRACTICE_TEMPLATES.filter(item => item.group === group.id)) {
      const item = button(entry.chip, 'card');
      // The mock's prompt updates locally without creating a real practice session.
      item.addEventListener('click', () => {
        const replacement = practiceMock({ step: 1, templateId: entry.id });
        frame.replaceWith(replacement);
        replacement.querySelector('[aria-pressed="true"]')?.focus();
      });
      item.setAttribute('aria-pressed', String(phase > 0 && template.id === entry.id));
      if (entry.id === template.id) picked = item;
      list.append(item);
    }
    picker.append(list);
  }
  if (phase < 2) chatPane.append(picker);
  else {
    const bubble = el('p', 'sk-practice-message', prompt ?? template.prompt);
    chatPane.append(bubble);
    if (phase === 2) chatPane.append(el('p', 'sk-practice-status', '만드는 중…'));
    if (phase === 3) chatPane.append(el('p', 'sk-practice-status', 'v1 버전을 만들었어요.'));
  }

  const composer = el('div', 'sk-composer');
  const input = el('div', 'sk-composer-field');
  input.setAttribute('aria-label', '프롬프트');
  const text = phase === 1 ? prompt ?? template.prompt : '만들고 싶은 수업 도구를 적어 주세요.';
  const typing = typedLine(text, phase === 1, 1750, emphasis);
  typing.paint(1);
  input.append(typing.line);
  const send = button('보내기', 'primary');
  send.disabled = phase === 0 || phase === 3;
  send.addEventListener('click', () => {
    frame.replaceWith(practiceMock({ step: phase === 1 ? 2 : 3, templateId, prompt, tab, codeTab, roulette, emphasis }));
  });
  composer.append(input, send);
  chatPane.append(composer);

  if (phase < 3) {
    runPane.append(el('p', 'sk-empty', '앱을 만들면 여기에 실행 화면이 열려요.'));
  }
  if (phase === 1) cue(frame, picked, typing);
  if (phase === 2) cue(frame, send);
  if (phase === 3) cue(frame, previewTabs(runPane, template, tab, codeTab, roulette));
  return frame;
}

function publicUrl(origin, lectureSlug, appSlug = '') {
  const site = new URL(origin, demoOrigin);
  const path = '/' + encodeURIComponent(lectureSlug) + '/' + (appSlug ? encodeURIComponent(appSlug) + '/' : '');
  return new URL(path, /^https?:$/.test(site.protocol) ? site.origin : demoOrigin);
}

/** 0: address input, 1: check, 2: publish and show QR, 3: show the existing address with v2 selected. */
export function deployMock({
  step = 0, origin = demoOrigin, lectureSlug = 'hallym-1127', appSlug = 'order',
  title = ROULETTE_EXAMPLE.title
} = {}) {
  const phase = Math.trunc(number(step, 0, 0, 3));
  const frame = mockWindow('배포하기');
  const panel = el('div', 'sk-deploy');
  const form = el('div', 'sk-deploy-form');
  const picked = el('p', 'sk-deploy-version', '고른 버전: v' + (phase === 3 ? 2 : 1) + ' · ' + title);
  const inputName = el('strong', '', '앱 주소');
  const row = el('div', 'sk-deploy-row');
  const address = publicUrl(origin, lectureSlug, appSlug);
  const base = publicUrl(origin, lectureSlug);
  const input = el('div', 'sk-deploy-input');
  const typing = typedLine(appSlug, false, 520);
  typing.paint(1);
  input.append(typing.line);
  const check = button('주소 확인');
  const publish = button('배포하기', 'primary');
  publish.disabled = phase === 0;
  row.append(el('span', 'sk-deploy-prefix', base.href.replace(/^https?:\/\//, '')), input, check);
  form.append(picked, inputName, row);
  if (phase === 1) form.append(el('p', 'sk-deploy-ok', '사용할 수 있는 주소예요.'));
  form.append(publish);
  panel.append(form);
  frame.append(panel);
  const options = { origin, lectureSlug, appSlug, title };
  check.addEventListener('click', () => frame.replaceWith(deployMock({ ...options, step: 1 })));
  publish.addEventListener('click', () => frame.replaceWith(deployMock({ ...options, step: 2 })));

  let again;
  if (phase >= 2) {
    const saved = el('div', 'sk-deploy-saved');
    const label = el('strong', '', '내 앱 주소');
    const link = el('a', 'sk-deploy-url', address.href);
    link.href = address.href;
    link.target = '_blank';
    link.rel = 'noopener';
    const info = el('div', 'sk-deploy-info');
    const qr = el('div', 'sk-deploy-qr');
    renderUrlQr(qr, address.href, title + ' 주소 QR 코드');
    info.append(label, link, el('p', 'sk-deploy-meta', 'v1 · ' + title));
    if (phase === 3) {
      again = button('v2로 다시 배포', 'primary');
      again.addEventListener('click', () => {
        info.querySelector('.sk-deploy-meta').textContent = 'v2 · ' + title;
        again.remove();
      });
      info.append(again);
    }
    saved.append(info, qr);
    panel.append(saved);
  }
  const targets = [input, check, publish, again];
  cue(frame, targets[phase], phase === 0 ? typing : undefined);
  return frame;
}

/** Reveal cards progressively with visible. Each app has { title, nickname, slug }. */
export function lectureMock(apps, { visible = apps.length, lectureSlug = 'hallym-1127', origin = demoOrigin, focusSlug } = {}) {
  const frame = mockWindow('선생님들이 만든 수업 도구');
  const page = el('div', 'sk-lecture');
  const base = publicUrl(origin, lectureSlug);
  const shown = apps.slice(0, number(visible, apps.length, 0, apps.length));
  page.append(el('p', 'sk-lecture-address', base.href + ' · 앱 ' + shown.length + '개'));
  if (!shown.length) page.append(el('p', 'sk-empty', '아직 공개된 앱이 없어요.'));
  const list = el('ul', 'sk-lecture-apps');
  let focused;
  shown.forEach(({ title, nickname, slug }, index) => {
    const item = el('li', 'sk-lecture-card');
    const address = publicUrl(origin, lectureSlug, slug);
    item.style.setProperty('--sk-card-delay', Math.min(index, 8) * 110 + 'ms');
    const link = el('a');
    link.href = address.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.append(el('strong', '', title), el('span', '', nickname + ' 선생님'), el('code', '', address.pathname));
    if (slug === focusSlug) focused = link;
    item.append(link);
    list.append(item);
  });
  page.append(list);
  frame.append(page);
  if (focused) cue(frame, focused);
  return frame;
}

/** 인물이 든 큰 장면 그림(페더 포함)과 그 10초 반복 영상. place: 'right'(기본) | 'left' | 'corner'.
 *  동작 줄이기에서는 멈춘 그림(scene-<key>.webp)만, 인쇄에서는 영상을 감춘다. */
export function scene(key, { place = 'right' } = {}) {
  const box = el('div', 'vd-scene-loop');
  box.dataset.place = place;
  box.setAttribute('aria-hidden', 'true');
  if (!assetKey.test(key)) return box;
  if (still()) {
    box.append(artImage('', `/art/scene-${key}.webp`));
  } else {
    const video = el('video');
    Object.assign(video, { muted: true, loop: true, autoplay: true, playsInline: true, poster: `/art/scene-${key}.webp`, src: `/art/scene-${key}-loop.mp4` });
    video.setAttribute('disablepictureinpicture', '');
    box.append(video);
    video.play?.().catch(() => {});
  }
  return box;
}
