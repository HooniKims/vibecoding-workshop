// Keep the complete text in each bubble. Inline spans only change which glyphs are painted,
// so the wrapping and the screen reader's text stay the same during playback.
const runs = new WeakMap();
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const firstVowel = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 };
const firstFinal = { 3: 1, 5: 4, 6: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 18: 17 };
const syllable = (initial, vowel, final) => String.fromCharCode(0xac00 + initial * 588 + vowel * 28 + final);

function composition(character) {
  const code = character.codePointAt(0) - 0xac00;
  if (code < 0 || code >= 11172) return [character];
  const initial = Math.floor(code / 588);
  const vowel = Math.floor((code % 588) / 28);
  const final = code % 28;
  const forms = [initials[initial]];
  if (vowel in firstVowel) forms.push(syllable(initial, firstVowel[vowel], 0));
  forms.push(syllable(initial, vowel, 0));
  if (final in firstFinal) forms.push(syllable(initial, vowel, firstFinal[final]));
  if (final) forms.push(character);
  return forms;
}

function timeline(chars, teacher) {
  const frames = [];
  let time = teacher ? 280 : 480;
  if (teacher) {
    chars.forEach((char, index) => {
      const forms = composition(char);
      forms.forEach((form, part) => {
        const last = part === forms.length - 1;
        frames.push({ time, count: last ? index + 1 : index, glyph: last ? '' : form });
        time += forms.length > 1 ? 35 : 48;
      });
      if (/[,.?!]/.test(char)) time += 95;
    });
  } else {
    let count = 0;
    while (count < chars.length) {
      const size = [3, 2, 4][frames.length % 3];
      count = Math.min(count + size, chars.length);
      frames.push({ time, count, glyph: '' });
      time += /[,.?!]/.test(chars[count - 1]) ? 175 : 105;
    }
  }
  return { frames, end: time + (teacher ? 220 : 470) };
}

export function stopRevisionMotion(root) {
  const run = runs.get(root);
  if (!run) return false;
  runs.delete(root);
  run.view.cancelAnimationFrame(run.raf);
  run.events.abort();
  run.text.textContent = run.original;
  delete run.scene.dataset.playing;
  delete run.scene.dataset.motionPhase;
  return true;
}

export function canPlayRevisionMotion(root, step) {
  return Boolean((step === 0 || step === 1) && root.querySelector('.vd-revision') && allowsMotion(root));
}

export function playRevisionMotion(root, step) {
  if (!canPlayRevisionMotion(root, step)) return false;
  stopRevisionMotion(root);
  const scene = root.querySelector('.vd-revision');
  const view = root.ownerDocument.defaultView;
  const reduce = view.matchMedia('(prefers-reduced-motion: reduce)');
  const print = view.matchMedia('print');

  const teacher = step === 0;
  const text = scene.querySelector(teacher ? '[data-type="teacher"]' : '[data-type="solar"]');
  const original = text.textContent;
  const chars = Array.from(original);
  const { frames, end } = timeline(chars, teacher);
  const makeSpan = (name) => {
    const span = root.ownerDocument.createElement('span');
    span.className = name;
    return span;
  };
  const typed = makeSpan('vd-type-written');
  const composing = makeSpan('vd-type-composing');
  const cursor = makeSpan('vd-type-cursor');
  const rest = makeSpan('vd-type-rest');
  cursor.setAttribute('aria-hidden', 'true');
  rest.textContent = original;
  text.replaceChildren(typed, composing, cursor, rest);
  scene.dataset.playing = teacher ? 'teacher' : 'solar';
  scene.dataset.motionPhase = teacher ? 'ready' : 'waiting';

  const events = new view.AbortController();
  const run = { scene, view, text, original, events, raf: 0 };
  runs.set(root, run);
  const stop = () => stopRevisionMotion(root);
  const mediaChanged = (event) => { if (event.matches) stop(); };
  reduce.addEventListener('change', mediaChanged, { signal: events.signal });
  print.addEventListener('change', mediaChanged, { signal: events.signal });
  view.addEventListener('beforeprint', stop, { signal: events.signal });
  view.addEventListener('pagehide', stop, { signal: events.signal });
  let last = view.performance.now();
  let elapsed = 0;
  let index = 0;
  function tick(now) {
    if (!root.isConnected) {
      stop();
      return;
    }
    elapsed += Math.min(100, Math.max(0, now - last));
    last = now;
    const start = index;
    while (index < frames.length && frames[index].time <= elapsed) index++;
    if (index !== start) {
      const { count, glyph } = frames[index - 1];
      scene.dataset.motionPhase = index === frames.length ? (teacher ? 'sent' : 'settling') : 'typing';
      typed.textContent = chars.slice(0, count).join('');
      composing.textContent = glyph ? chars[count] : '';
      composing.dataset.compose = glyph;
      rest.textContent = chars.slice(count + Number(Boolean(glyph))).join('');
    }
    if (elapsed >= end) stop();
    else run.raf = view.requestAnimationFrame(tick);
  }
  run.raf = view.requestAnimationFrame(tick);
  return true;
}

function allowsMotion(root) {
  const view = root.ownerDocument.defaultView;
  return view && !view.matchMedia('(prefers-reduced-motion: reduce)').matches && !view.matchMedia('print').matches;
}

export function explanatoryAnimations(root) {
  if (!allowsMotion(root) || !root.getAnimations) return [];
  return root.getAnimations({ subtree: true }).filter((animation) =>
    animation.animationName && animation.effect.target?.hasAttribute?.('data-explain-motion')
    && Number.isFinite(animation.effect.getComputedTiming().endTime));
}
