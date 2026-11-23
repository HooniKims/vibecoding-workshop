// PRACTICE_MODE=1 또는 키가 없을 때 AI 대신 돌려주는 연습용 HTML 앱(수도여고 mock-apps.js를 이 연수의 예시에 맞춰 옮김).
// 모든 앱은 html-rules의 검사를 통과해야 한다. 앱 데이터는 <script id="mock-data">에 넣어 두고, 수정 요청 때 다시 읽는다.
import { NEEDS_NOTICE, PRACTICE_NOTICE } from './html-rules.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

const NAMES = ['가온', '나래', '다솜', '라온', '마루', '바다', '새봄', '아라', '자람', '하늘', '한결', '해솔'];
const GROUPS = ['1모둠', '2모둠', '3모둠', '4모둠'];

const CSS = `*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:#f7f1e5;color:#172f2e;font:20px/1.55 "Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;padding:clamp(14px,3vw,36px)}
main{max-width:880px;margin:0 auto;background:#fffdf4;border:2px solid #172f2e;border-radius:18px;padding:clamp(18px,3.5vw,40px);box-shadow:6px 6px 0 #d7e4dc}
h1{margin:0 0 6px;font-size:clamp(28px,4.4vw,44px);line-height:1.2;color:#15584d}
.lead{margin:0 0 18px;color:#3d5a50}
label{display:block;font-weight:700;margin:12px 0 6px}
textarea,input,select{font:inherit;width:100%;border:2px solid #476c60;border-radius:10px;padding:10px 12px;background:#fff}
textarea{resize:vertical}
button{font:inherit;font-weight:700;min-height:52px;padding:10px 20px;border:2px solid #15584d;border-radius:12px;background:#fff;color:#15584d;cursor:pointer}
button.primary{background:#15584d;color:#fffaf0}
button:disabled{opacity:.45;cursor:default}
button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #f2be4e;outline-offset:2px}
.row{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
.warn{color:#a2452f;min-height:1.5em;margin:6px 0 0}
.big{display:block;font-size:clamp(44px,10vw,112px);line-height:1.1;font-weight:800;text-align:center;margin:18px 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.order{list-style:none;counter-reset:n;padding:0;margin:16px 0 0;display:grid;gap:8px}
.order li{counter-increment:n;display:flex;gap:14px;align-items:center;padding:12px 16px;border:2px solid #c9bcaa;border-radius:12px;font-size:clamp(22px,3.2vw,32px);font-weight:700;background:#fff}
.order li::before{content:counter(n) "번";min-width:3em;color:#476c60;font-size:.7em}
.order li.current{border-color:#15584d;background:#e6f1e8}
.order li.done{opacity:.5}
.turns{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;margin:16px 0}
.turn{border-radius:14px;padding:16px 20px;background:#15584d;color:#fffaf0}
.turn.next{background:#f9e8bb;color:#3b3420}
.turn span{display:block;font-size:18px}
.turn strong{display:block;font-size:clamp(36px,7vw,72px);line-height:1.15;overflow-wrap:anywhere}
.grid{display:grid;gap:10px}
.seat,.box,.team{border:2px solid #c9bcaa;border-radius:12px;padding:12px;background:#fff;text-align:center;font-weight:700}
.board{background:#15584d;color:#fffaf0;text-align:center;border-radius:10px;padding:8px;margin-bottom:14px}
.box h2,.team h2{margin:0 0 6px;font-size:22px;color:#15584d}
.box ul{list-style:none;margin:0;padding:0}
.team.lead-team{border-width:5px;border-color:#f2be4e}
.team strong{display:block;font-size:clamp(40px,8vw,72px)}
.checks{list-style:none;padding:0;margin:12px 0;display:grid;gap:8px}
.checks li{display:flex;gap:10px;align-items:center}
.checks button.item{flex:1;text-align:left}
.checks button.item[aria-pressed="true"]{background:#e6f1e8;text-decoration:line-through}
.steps{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
.steps li{border:2px solid #c9bcaa;border-radius:10px;padding:8px;text-align:center}
.steps li.on{background:#15584d;color:#fffaf0;border-color:#15584d}
.warning{background:#fff1c2}.over{background:#ffd9cf}
.hidden{display:none}
footer{margin-top:22px;font-size:14px;color:#5b6d63}
footer p{margin:4px 0}
@media (max-width:600px){.turns{grid-template-columns:1fr}}`;

function page(kind, data, title, body, script) {
  const notes = (data.revisions || []).map((text) => `<p>고친 부탁: ${esc(text)}</p>`).join('');
  const notice = data.notice ? `<p>${esc(PRACTICE_NOTICE)}</p>` : '';
  const origin = data.legacy ? '이전 연수에서 저장한 앱을 HTML로 옮겼어요.' : '연습용 예제 · 실제 AI가 만든 결과가 아니에요.';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="mock-kind" content="${esc(kind)}">
<title>${esc(title)}</title>
<style>
${CSS}
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
${data.intro ? `<p class="lead">${esc(data.intro)}</p>` : ''}
${body}
<footer>${notice}${notes}<p>${origin}</p></footer>
</main>
<script id="mock-data" type="application/json">${json({ kind, title, ...data })}</script>
<script>
const d = JSON.parse(document.getElementById('mock-data').textContent);
const $ = (id) => document.getElementById(id);
const lines = (text) => text.split('\\n').map((s) => s.trim()).filter(Boolean);
function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
${script}
</script>
</body>
</html>`;
}

const BUILDERS = {
  order(d) {
    const turns = d.showNext
      ? '<section id="turns" class="turns hidden"><div class="turn"><span>지금 발표</span><strong id="now"></strong></div><div class="turn next"><span>다음 발표</span><strong id="after"></strong></div></section>'
      : '';
    const nextBtn = d.showNext || d.reveal === 'one' ? `<button id="next" disabled>${esc(d.nextLabel)}</button>` : '';
    return {
      body: `<label for="roster">명단 · 한 줄에 하나씩</label><textarea id="roster" rows="5"></textarea><p id="warn" class="warn" role="alert"></p>
<div class="row"><button id="draw" class="primary">${esc(d.drawLabel)}</button>${nextBtn}</div>${turns}<ol id="order" class="order"></ol>`,
      script: `let order = [], at = 0;
$('roster').value = d.entries.join('\\n');
function paint() {
  const list = $('order');
  list.textContent = '';
  const shown = d.reveal === 'one' ? order.slice(0, at + 1) : order;
  shown.forEach((name, i) => {
    const li = document.createElement('li');
    li.textContent = name;
    if (d.showNext && i === at) li.className = 'current';
    if (d.showNext && i < at) li.className = 'done';
    list.appendChild(li);
  });
  if (d.showNext) {
    $('turns').classList.toggle('hidden', !order.length);
    $('now').textContent = order[at] || '';
    $('after').textContent = order[at + 1] || '마지막 모둠이에요';
  }
  if ($('next')) $('next').disabled = !order.length || at >= order.length - 1;
}
$('draw').onclick = () => {
  const names = lines($('roster').value);
  if (names.length < 2) { $('warn').textContent = '명단을 두 줄 이상 적어 주세요.'; return; }
  if (new Set(names).size !== names.length) { $('warn').textContent = '같은 이름이 두 번 들어갔어요.'; return; }
  $('warn').textContent = '';
  order = shuffle(names);
  at = 0;
  paint();
};
if ($('next')) $('next').onclick = () => { if (at < order.length - 1) { at++; paint(); } };`,
    };
  },
  seat(d) {
    return {
      body: `<label for="roster">명단 · 한 줄에 하나씩</label><textarea id="roster" rows="4"></textarea><p id="warn" class="warn" role="alert"></p>
<div class="row"><button id="draw" class="primary">자리 뽑기</button></div><div class="board">칠판</div><div id="seats" class="grid" style="grid-template-columns:repeat(4,1fr)"></div>`,
      script: `$('roster').value = d.names.join('\\n');
$('draw').onclick = () => {
  const names = lines($('roster').value);
  if (new Set(names).size !== names.length) { $('warn').textContent = '같은 이름이 두 번 들어갔어요.'; return; }
  $('warn').textContent = '';
  const seats = $('seats');
  seats.textContent = '';
  shuffle(names).forEach((name) => {
    const div = document.createElement('div');
    div.className = 'seat';
    div.textContent = name;
    seats.appendChild(div);
  });
};`,
    };
  },
  groups(d) {
    return {
      body: `<label for="roster">명단 · 한 줄에 하나씩</label><textarea id="roster" rows="4"></textarea>
<label for="count">모둠 수</label><select id="count"><option>2</option><option>3</option><option selected>4</option><option>5</option><option>6</option></select>
<div class="row"><button id="split" class="primary">모둠 나누기</button></div><div id="boxes" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))"></div>`,
      script: `$('roster').value = d.names.join('\\n');
$('split').onclick = () => {
  const names = shuffle(lines($('roster').value));
  const count = Number($('count').value);
  const groups = Array.from({ length: count }, () => []);
  names.forEach((name, i) => groups[i % count].push(name));
  const boxes = $('boxes');
  boxes.textContent = '';
  groups.forEach((members, i) => {
    const box = document.createElement('section');
    box.className = 'box';
    const h = document.createElement('h2');
    h.textContent = (i + 1) + '모둠';
    const ul = document.createElement('ul');
    members.forEach((m) => { const li = document.createElement('li'); li.textContent = m; ul.appendChild(li); });
    box.append(h, ul);
    boxes.appendChild(box);
  });
};`,
    };
  },
  timer(d) {
    return {
      body: `<label for="mins">활동 시간(분)</label><input id="mins" type="number" min="1" max="120" value="${Number(d.minutes) || 5}">
<strong id="clock" class="big">05:00</strong><p id="done" class="big hidden">${esc(d.endText)}</p>
<div class="row"><button id="start" class="primary">시작</button><button id="pause">멈춤</button><button id="reset">처음으로</button></div>`,
      script: `let left = 0, timer = null;
const fmt = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
function paint() {
  $('clock').textContent = fmt(left);
  $('done').classList.toggle('hidden', left > 0);
  document.body.classList.toggle('warning', ${d.warnColor ? 'left > 0 && left <= 60' : 'false'});
}
function reset() { clearInterval(timer); timer = null; left = Math.max(1, Math.min(120, Number($('mins').value) || 5)) * 60; paint(); }
$('start').onclick = () => {
  if (timer || left <= 0) return;
  timer = setInterval(() => { left = Math.max(0, left - 1); paint(); if (left === 0) { clearInterval(timer); timer = null; } }, 1000);
};
$('pause').onclick = () => { clearInterval(timer); timer = null; };
$('reset').onclick = reset;
$('mins').onchange = reset;
reset();`,
    };
  },
  talk(d) {
    return {
      body: `<p class="lead">발표 중: <b id="team">1</b>번째 모둠</p><strong id="clock" class="big">03:00</strong>
<div class="row"><button id="start" class="primary">발표 시작</button><button id="next">다음 모둠</button></div>`,
      script: `const total = ${Number(d.seconds) || 180};
let left = total, team = 1, timer = null;
const fmt = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
function paint() {
  $('clock').textContent = left > 0 ? fmt(left) : '시간이 다 됐어요';
  $('team').textContent = team;
  document.body.classList.toggle('warning', left > 0 && left <= 30);
  document.body.classList.toggle('over', left === 0);
}
$('start').onclick = () => {
  if (timer || left === 0) return;
  timer = setInterval(() => { left = Math.max(0, left - 1); paint(); if (!left) { clearInterval(timer); timer = null; } }, 1000);
};
$('next').onclick = () => { clearInterval(timer); timer = null; left = total; team++; paint(); };
paint();`,
    };
  },
  dday(d) {
    return {
      body: `<label for="date">시험 날짜</label><input id="date" type="date"><strong id="days" class="big">날짜를 골라 주세요</strong>
<h2>이번 주에 할 일</h2><ul id="tasks" class="checks"></ul>`,
      script: `$('date').onchange = (e) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const n = Math.round((new Date(e.target.value + 'T00:00:00') - today) / 86400000);
  $('days').textContent = Number.isNaN(n) ? '날짜를 골라 주세요' : n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + Math.abs(n);
};
d.tasks.forEach((task) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'item';
  b.textContent = task;
  b.setAttribute('aria-pressed', 'false');
  b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  li.appendChild(b);
  $('tasks').appendChild(li);
});`,
    };
  },
  quiz() {
    return {
      body: `<p id="progress" class="lead"></p><strong id="word" class="big"></strong><p id="meaning" class="big hidden" style="font-size:clamp(28px,6vw,56px);color:#15584d"></p>
<div class="row" id="ask"><button id="show" class="primary">뜻 보기</button></div>
<div class="row hidden" id="answer"><button id="know" class="primary">알았어요</button><button id="again">다시 볼래요</button></div>
<div class="row hidden" id="finish"><button id="restart" class="primary">처음부터</button></div>`,
      script: `let i = 0, score = 0;
function paint() {
  const done = i >= d.words.length;
  $('word').textContent = done ? score + ' / ' + d.words.length + '개 알았어요' : d.words[i][0];
  $('meaning').textContent = done ? '' : d.words[i][1];
  $('meaning').classList.add('hidden');
  $('progress').textContent = done ? '결과' : (i + 1) + ' / ' + d.words.length;
  $('ask').classList.toggle('hidden', done);
  $('answer').classList.add('hidden');
  $('finish').classList.toggle('hidden', !done);
}
$('show').onclick = () => { $('meaning').classList.remove('hidden'); $('ask').classList.add('hidden'); $('answer').classList.remove('hidden'); };
$('know').onclick = () => { score++; i++; paint(); };
$('again').onclick = () => { i++; paint(); };
$('restart').onclick = () => { i = 0; score = 0; paint(); };
paint();`,
    };
  },
  checklist(d) {
    return {
      body: `<strong id="left" class="big"></strong><ul id="items" class="checks"></ul>
<label for="add">준비물 추가</label><div class="row"><input id="add" placeholder="예: 물통" style="flex:1"><button id="addBtn">추가</button></div>`,
      script: `const items = d.items.map((name) => ({ name, done: false }));
function paint() {
  const list = $('items');
  list.textContent = '';
  items.forEach((item, idx) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'item';
    b.textContent = item.name;
    b.setAttribute('aria-pressed', String(item.done));
    b.onclick = () => { item.done = !item.done; paint(); };
    const del = document.createElement('button');
    del.textContent = '지우기';
    del.onclick = () => { items.splice(idx, 1); paint(); };
    li.append(b, del);
    list.appendChild(li);
  });
  const left = items.filter((x) => !x.done).length;
  $('left').textContent = items.length && !left ? '모두 챙겼어요' : '남은 준비물 ' + left + '개';
}
$('addBtn').onclick = () => { const v = $('add').value.trim(); if (v) { items.push({ name: v, done: false }); $('add').value = ''; paint(); } };
paint();`,
    };
  },
  score(d) {
    return {
      body: `<div id="teams" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"></div><div class="row"><button id="reset">점수 처음으로</button></div>`,
      script: `const scores = d.teams.map(() => 0);
function paint() {
  const box = $('teams');
  box.textContent = '';
  const best = Math.max(...scores);
  d.teams.forEach((name, i) => {
    const t = document.createElement('section');
    t.className = 'team' + (best > 0 && scores[i] === best ? ' lead-team' : '');
    const h = document.createElement('h2'); h.textContent = name;
    const s = document.createElement('strong'); s.textContent = scores[i];
    const row = document.createElement('div'); row.className = 'row';
    const plus = document.createElement('button'); plus.className = 'primary'; plus.textContent = '+1';
    plus.onclick = () => { scores[i]++; paint(); };
    const minus = document.createElement('button'); minus.textContent = '-1';
    minus.onclick = () => { scores[i]--; paint(); };
    row.append(plus, minus);
    t.append(h, s, row);
    box.appendChild(t);
  });
}
$('reset').onclick = () => { scores.fill(0); paint(); };
paint();`,
    };
  },
  board(d) {
    return {
      body: `<p id="clock" style="text-align:right;font-size:28px;font-weight:700;margin:0"></p>
<h2 contenteditable="true" style="font-size:clamp(30px,5vw,52px);margin:8px 0">${esc(d.topic)}</h2>
<ol class="order">${d.tasks.map((t) => `<li contenteditable="true">${esc(t)}</li>`).join('')}</ol>`,
      script: `function tick() { const n = new Date(); $('clock').textContent = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); }
tick();
setInterval(tick, 10000);`,
    };
  },
  steps(d) {
    return {
      body: `<p id="count" class="lead"></p><strong id="now" class="big"></strong>
<div class="row"><button id="prev">이전 단계</button><button id="next" class="primary">다음 단계</button></div><ol id="steps" class="steps"></ol>`,
      script: `let at = 0;
function paint() {
  $('now').textContent = d.steps[at];
  $('count').textContent = (at + 1) + ' / ' + d.steps.length + ' 단계';
  $('prev').disabled = at === 0;
  $('next').disabled = at === d.steps.length - 1;
  const list = $('steps');
  list.textContent = '';
  d.steps.forEach((s, i) => { const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + s; if (i === at) li.className = 'on'; list.appendChild(li); });
}
$('prev').onclick = () => { if (at > 0) { at--; paint(); } };
$('next').onclick = () => { if (at < d.steps.length - 1) { at++; paint(); } };
paint();`,
    };
  },
  choice(d) {
    return {
      body: `<p style="font-size:26px;font-weight:700">${esc(d.question)}</p><div id="opts" class="row"></div><p id="feedback" class="lead" role="status"></p>
<div class="row"><button id="retry">${esc(d.retryLabel || '다시 고르기')}</button></div>`,
      script: `d.options.forEach((o) => {
  const b = document.createElement('button');
  b.textContent = o.label;
  b.onclick = () => { $('feedback').textContent = o.feedback; };
  $('opts').appendChild(b);
});
$('retry').onclick = () => { $('feedback').textContent = ''; };`,
    };
  },
};

const DEFAULTS = {
  order: { title: '우리 반 발표 순서', entries: GROUPS, showNext: false, reveal: 'all', drawLabel: '순서 뽑기', nextLabel: '다음 발표' },
  seat: { title: '우리 반 자리 뽑기', names: NAMES },
  groups: { title: '모둠 나누기', names: NAMES },
  timer: { title: '활동 타이머', minutes: 5, endText: '활동 끝! 자리로 돌아와요', warnColor: false },
  talk: { title: '발표 시간 알림', seconds: 180 },
  dday: { title: '시험 D-day', tasks: ['단원 정리 노트 쓰기', '기출 문제 10개 풀기', '틀린 문제 다시 보기'] },
  quiz: { title: '오늘의 단어 퀴즈', words: [['apple', '사과'], ['river', '강'], ['borrow', '빌리다'], ['brave', '용감한'], ['library', '도서관']] },
  checklist: { title: '내일 준비물 체크리스트', items: ['실내화', '체육복', '색연필', '가위', '풀'] },
  score: { title: '모둠 점수판', teams: GROUPS },
  board: { title: '오늘의 수업 안내판', topic: '오늘의 수업 주제', tasks: ['자료 읽기', '모둠 토의', '결과 발표'] },
  steps: { title: '활동 단계 안내', steps: ['자료 읽기', '모둠 토의', '결과 정리', '발표 준비'] },
};

export function detectKind(prompt) {
  const p = String(prompt).normalize('NFC');
  if (/자리\s*(?:뽑|배치|바꾸|바꿈|정하|표)/.test(p)) return 'seat';
  if (/(?:모둠|팀)\s*(?:나누|편성)/.test(p)) return 'groups';
  if (/발표\s*시간|발표\s*타이머/.test(p)) return 'talk';
  if (/타이머|스톱워치|시간\s*재/.test(p)) return 'timer';
  if (/d-?day|디데이|시험\s*날짜|며칠\s*남/i.test(p)) return 'dday';
  if (/퀴즈|단어/.test(p)) return 'quiz';
  if (/준비물|체크\s*리스트/.test(p)) return 'checklist';
  if (/점수/.test(p)) return 'score';
  if (/단계/.test(p)) return 'steps';
  if (/안내판|수업\s*안내|오늘의\s*수업/.test(p)) return 'board';
  if (/순서|뽑기|추첨|룰렛|섞/.test(p)) return 'order';
  return 'board';
}

function readMockData(html) {
  const m = String(html ?? '').match(/<script id="mock-data" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    return data && BUILDERS[data.kind] ? data : null;
  } catch {
    return null;
  }
}

export function renderMock(kind, data) {
  const { title, ...rest } = data;
  const { body, script } = BUILDERS[kind](rest);
  return page(kind, rest, title, body, script);
}

/** 연습용 HTML 앱을 만든다. 이전 HTML이 연습용 앱이면 요청에 맞춰 조금 고친다. */
export function mockApp({ prompt, previousHtml = null }) {
  const text = String(prompt ?? '');
  const prev = previousHtml ? readMockData(previousHtml) : null;
  if (prev) {
    const { kind, ...data } = prev;
    data.revisions = [...(data.revisions || []), text].slice(-5);
    if (kind === 'order') {
      if (/하나씩|한\s*(?:모둠|팀|명|차례)씩/.test(text)) { data.reveal = 'one'; data.showNext = false; }
      else if (/한꺼번에|한눈에|전체/.test(text)) data.reveal = 'all';
      if (/다음\s*(?:발표\s*)?(?:모둠|팀|차례|순서|사람)/.test(text)) data.showNext = !/숨겨|숨기|안\s*보/.test(text);
    }
    if (kind === 'timer' && /색/.test(text)) data.warnColor = true;
    if (NEEDS_NOTICE.test(text)) data.notice = true;
    return renderMock(kind, data);
  }
  const kind = detectKind(text);
  const quoted = text.match(/[‘'"“]([^’'"”]{1,40})[’'"”]/)?.[1]?.trim();
  const data = { ...DEFAULTS[kind], title: quoted || DEFAULTS[kind].title };
  if (kind === 'order' && /다음\s*(?:발표\s*)?(?:모둠|팀|차례)/.test(text)) data.showNext = true;
  if (kind === 'board' && !/안내판|수업\s*안내|오늘의\s*수업/.test(text)) data.topic = [...text].slice(0, 80).join('');
  if (NEEDS_NOTICE.test(text)) data.notice = true;
  return renderMock(kind, data);
}

/** 이전 버전(JSON 화면 정의)을 실행할 수 있는 HTML로 옮긴다. */
export function legacyAppHtml(app) {
  try {
    if (app?.kind === 'roulette') {
      return renderMock('order', {
        title: String(app.title || '발표 순서'), intro: String(app.intro || ''), legacy: true,
        entries: Array.isArray(app.entries) ? app.entries.map(String) : GROUPS,
        reveal: app.reveal === 'one' ? 'one' : 'all', showNext: app.showNext === true,
        drawLabel: String(app.drawLabel || '순서 뽑기'), nextLabel: String(app.nextLabel || '다음 발표'),
      });
    }
    return renderMock('choice', {
      title: String(app?.title || '선택 활동'), intro: String(app?.intro || ''), legacy: true,
      question: String(app?.question || ''), retryLabel: String(app?.retryLabel || '다시 고르기'),
      options: (Array.isArray(app?.options) ? app.options : []).map((o) => ({ label: String(o?.label ?? ''), feedback: String(o?.feedback ?? '') })),
    });
  } catch {
    return renderMock('board', { title: '이전 앱', topic: '이전 연수에서 만든 앱', tasks: [], legacy: true });
  }
}
