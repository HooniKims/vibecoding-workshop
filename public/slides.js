// 슬라이드 전체 보기: 로그인이나 수업 방 없이 22장을 언제든 넘겨 본다.
// 주소: /slides.html#5-2 (5장 2단계). ←/→ 단계, PageUp/PageDown 장, Home/End 처음·끝, N 대본, F 전체 화면.
// 11장 입장 QR 같은 실시간 칸은 수업 방이 없으므로 안내 문구만 보인다.
import { slides, renderDeck } from './deck.js';
import { NARRATION } from './video-script.js';

const stage = document.getElementById('sl-stage');
const pos = document.getElementById('sl-pos');
const jump = document.getElementById('sl-jump');
const notes = document.getElementById('sl-notes');
const notesHead = document.getElementById('sl-notes-head');
const notesText = document.getElementById('sl-notes-text');
const notesButton = document.querySelector('[data-act="notes"]');

const cues = slides.flatMap((data, s) => data.steps.map((_, step) => ({ slide: s + 1, step })));
slides.forEach((data, s) => jump.add(new Option(`${s + 1}장 · ${data.title}`, String(s + 1))));

function fit() {
  const box = document.getElementById('sl-viewport').getBoundingClientRect();
  stage.style.setProperty('--fit', Math.min(box.width / 1920, box.height / 1080));
}
addEventListener('resize', fit);

let index = 0;
function show(i, { push = true } = {}) {
  index = Math.max(0, Math.min(cues.length - 1, i));
  const { slide, step } = cues[index];
  const data = slides[slide - 1];
  renderDeck(stage, { slide, step });
  pos.textContent = `${slide}장 ${step + 1}/${data.steps.length}`;
  pos.title = `${slides.length}장 중 ${slide}장, ${data.steps.length}단계 중 ${step + 1}단계`;
  jump.value = String(slide);
  const beat = data.steps[step];
  notesHead.textContent = `${slide}장 ${step + 1}단계 · ${beat.heading}`;
  notesText.textContent = NARRATION[slide]?.[step] ?? beat.detail;
  if (push) history.replaceState(null, '', `#${slide}-${step + 1}`);
}

function fromHash() {
  const [s, t] = location.hash.slice(1).split('-').map(Number);
  const i = cues.findIndex((c) => c.slide === s && c.step === (t || 1) - 1);
  return i >= 0 ? i : 0;
}
const slideStart = (slide) => cues.findIndex((c) => c.slide === slide);

function toggleNotes() {
  notes.hidden = !notes.hidden;
  document.documentElement.classList.toggle('has-notes', !notes.hidden);
  notesButton.setAttribute('aria-pressed', String(!notes.hidden));
  fit();
}
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

document.querySelector('.sl-bar').addEventListener('click', (event) => {
  const act = event.target.closest('[data-act]')?.dataset.act;
  if (act === 'prev') show(index - 1);
  if (act === 'next') show(index + 1);
  if (act === 'notes') toggleNotes();
  if (act === 'full') toggleFull();
});
jump.addEventListener('change', () => { show(slideStart(Number(jump.value))); jump.blur(); });

addEventListener('keydown', (event) => {
  if (event.target.closest?.('input, textarea, select') || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  const { slide } = cues[index];
  if (key === 'ArrowRight' || key === ' ' || key === 'ArrowDown') show(index + 1);
  else if (key === 'ArrowLeft' || key === 'ArrowUp') show(index - 1);
  else if (key === 'PageDown') show(slideStart(Math.min(slides.length, slide + 1)));
  else if (key === 'PageUp') show(slideStart(Math.max(1, slide - 1)));
  else if (key === 'Home') show(0);
  else if (key === 'End') show(cues.length - 1);
  else if (key === 'n' || key === 'N' || key === 'ㅜ') toggleNotes();
  else if (key === 'f' || key === 'F' || key === 'ㄹ') toggleFull();
  else return;
  event.preventDefault();
});
addEventListener('hashchange', () => show(fromHash(), { push: false }));

fit();
show(fromHash(), { push: false });
