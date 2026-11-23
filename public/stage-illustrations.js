// 발표 장면 그림: 종이를 오려 붙인 큰 삽화와 단계별 움직임.
// deck.js의 .vd-backdrop 맨 끝에 stageIllustration(art)의 결과를 넣는다. 숫자 키는 예전 장 번호에서 온 장면 이름이다.
// 단계마다 ‘원인 → 움직임 → 결과’가 차례로 보이도록, 움직임은 .vd-slide[data-step]에 맞춰
// stage-illustrations.css가 붙인다. 움직이는 요소에는 data-explain-motion을 달아
// 발표 막대의 ‘다음’(움직임 끝내기)과 ‘↻ 다시 보기’가 그대로 작동한다.
// 그림 파일이 아직 없으면(404) deck.js의 guardImages가 img를 숨기고, 옆의 CSS 그림이 대신 보인다.

const asset = (name) => new URL(`./art/${name}.webp`, import.meta.url).href;
const M = 'data-explain-motion';

// left/top은 장면 상자 기준 %, width는 장면 상자 너비 기준(cqw).
const at = (x, y, w, extra = '') => `style="left:${x}%;top:${y}%;width:${w}cqw;${extra}"`;
const div = (cls, inner = '', attrs = '') => `<div class="${cls}" ${attrs}>${inner}</div>`;
const img = (name, cls = '') =>
  `<img class="sa-img ${cls}" src="${asset(name)}" alt="" decoding="async" loading="lazy" draggable="false">`;
// 오려 붙인 그림 파일. 파일이 없으면 CSS 그림(fallback)으로 바뀐다.
const sprite = (name, cls, fallback, attrs = '') =>
  `<div class="sa-sprite ${cls}" ${attrs}>${img(name)}<span class="sa-fb">${fallback}</span></div>`;
const chip = (text, cls, attrs) => `<span class="sa-chip ${cls}" ${attrs}>${text}</span>`;
const lines = (n, cls = '') => Array.from({ length: n }, (_, i) =>
  `<i class="sa-line ${cls}" style="--i:${i}" ${M}></i>`).join('');

// ── 작은 그림(SVG) ───────────────────────────────────────
const svg = (body, box = '0 0 100 100', cls = '') =>
  `<svg class="sa-svg ${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;

const icon = {
  sun: svg(`<g class="sa-rays">${Array.from({ length: 8 }, (_, i) =>
    `<rect x="46" y="4" width="8" height="18" rx="4" fill="#efbd58" transform="rotate(${i * 45} 50 50)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="24" fill="#f2be4e"/><circle cx="43" cy="44" r="7" fill="#f8d98a"/>`),
  cloud: svg(`<path d="M24 70h52a16 16 0 0 0 2-32 22 22 0 0 0-42-6 16 16 0 0 0-12 38z" fill="#fffaf0" stroke="#c9bb98" stroke-width="3"/>`),
  rain: svg(`<path d="M20 52h56a14 14 0 0 0 2-28 20 20 0 0 0-38-6 14 14 0 0 0-20 34z" fill="#d9e2d8" stroke="#7f978a" stroke-width="3"/>
    ${[[30, 66], [50, 72], [70, 66], [40, 86], [62, 88]].map(([x, y], i) =>
      `<path class="sa-drop" style="--i:${i}" d="M${x} ${y - 9}q5 7 0 11q-5-4 0-11z" fill="#3f8f86"/>`).join('')}`),
  check: svg(`<circle cx="50" cy="50" r="44" fill="#0e635a"/><path d="M29 52l14 14 29-31" fill="none" stroke="#fff8e5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`),
  warn: svg(`<circle cx="50" cy="50" r="44" fill="#ef775b"/><text x="50" y="69" text-anchor="middle" font-size="56" font-weight="800" fill="#fff8e5">?</text>`),
  plane: svg(`<path d="M6 46 94 10 70 88 48 62z" fill="#fffaf0" stroke="#c9a464" stroke-width="3" stroke-linejoin="round"/>
    <path d="M48 62 94 10 40 54z" fill="#efd9a8"/><path d="M48 62l-4 22 14-14z" fill="#d5b26c"/>`),
  gear: svg(`<g fill="#efbd58">${Array.from({ length: 8 }, (_, i) =>
    `<rect x="42" y="2" width="16" height="22" rx="4" transform="rotate(${i * 45} 50 50)"/>`).join('')}
    <circle cx="50" cy="50" r="32"/></g><circle cx="50" cy="50" r="13" fill="#fff4da"/>`),
  coin: svg(`<circle cx="50" cy="50" r="44" fill="#e9a92e"/><circle cx="50" cy="50" r="34" fill="#f5c85a" stroke="#d99a24" stroke-width="4"/>
    <text x="50" y="66" text-anchor="middle" font-size="44" font-weight="800" fill="#b8761a">1</text>`),
  play: svg(`<circle cx="50" cy="50" r="44" fill="#ef775b"/><path d="M40 30v40l32-20z" fill="#fff8e5"/>`),
  refresh: svg(`<path d="M76 40A28 28 0 1 0 78 58" fill="none" stroke="#0e635a" stroke-width="10" stroke-linecap="round"/><path d="M62 34h20V14" fill="none" stroke="#0e635a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`),
  pencil: svg(`<g transform="rotate(-35 50 50)"><rect x="12" y="40" width="64" height="20" rx="3" fill="#efbd58"/>
    <rect x="12" y="40" width="14" height="20" fill="#ef775b"/><rect x="24" y="40" width="5" height="20" fill="#c9bb98"/>
    <path d="M76 40l18 10-18 10z" fill="#f2d7a8"/><path d="M88 46l6 4-6 4z" fill="#33433d"/></g>`),
  lens: svg(`<circle cx="40" cy="40" r="28" fill="#fff8e566" stroke="#0e635a" stroke-width="9"/><path d="M61 61l26 26" stroke="#c98a2e" stroke-width="12" stroke-linecap="round"/>`),
  power: svg(`<circle cx="50" cy="50" r="44" fill="#0e635a"/><path d="M50 24v26" stroke="#fff8e5" stroke-width="9" stroke-linecap="round"/><path d="M34 36a24 24 0 1 0 32 0" fill="none" stroke="#fff8e5" stroke-width="9" stroke-linecap="round"/>`),
  key: svg(`<rect x="6" y="10" width="88" height="80" rx="16" fill="#fffaf0" stroke="#476c60" stroke-width="5"/><path d="M28 50h40M54 34l16 16-16 16" fill="none" stroke="#0e635a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`),
  mug: svg(`<path d="M20 34h52v34a18 18 0 0 1-18 18H38a18 18 0 0 1-18-18z" fill="#ef775b"/><path d="M72 42h8a10 10 0 0 1 0 20h-8" fill="none" stroke="#ef775b" stroke-width="7"/><ellipse cx="46" cy="36" rx="24" ry="5" fill="#7b4b33"/>`),
  pair: svg(`<circle cx="34" cy="34" r="13" fill="#0e635a"/><circle cx="66" cy="34" r="13" fill="#ef775b"/><path d="M12 84a22 22 0 0 1 44 0z" fill="#0e635a"/><path d="M44 84a22 22 0 0 1 44 0z" fill="#ef775b"/>`),
  link: svg(`<g fill="none" stroke="#0e635a" stroke-width="10" stroke-linecap="round"><path d="M44 58a16 16 0 0 0 23 1l14-14a16 16 0 0 0-23-23l-6 6"/><path d="M56 42a16 16 0 0 0-23-1L19 55a16 16 0 0 0 23 23l6-6"/></g>`),
  book: svg(`<path d="M8 22q22-8 42 4v62q-20-12-42-4z" fill="#fffaf0" stroke="#476c60" stroke-width="4"/><path d="M92 22q-22-8-42 4v62q20-12 42-4z" fill="#fff4da" stroke="#476c60" stroke-width="4"/>`)
};

// 그림 파일이 없을 때 대신 보이는 오려 붙인 CSS 그림
const fallback = {
  laptop: svg(`<rect x="18" y="8" width="64" height="44" rx="5" fill="#0e635a"/><rect x="23" y="13" width="54" height="34" rx="2" fill="#fffaf0"/>
    <rect x="28" y="19" width="26" height="4" rx="2" fill="#efbd58"/><rect x="28" y="27" width="38" height="4" rx="2" fill="#9cc3b8"/><rect x="28" y="35" width="20" height="4" rx="2" fill="#ef775b"/>
    <path d="M8 56h84l-6 8H14z" fill="#d9a35f"/>`, '0 0 100 70'),
  mic: svg(`<rect x="34" y="6" width="32" height="52" rx="16" fill="#0e635a"/><path d="M40 18h20M40 28h20M40 38h20" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 40a26 26 0 0 0 52 0" fill="none" stroke="#efbd58" stroke-width="6" stroke-linecap="round"/><rect x="47" y="66" width="6" height="16" fill="#d9a35f"/><rect x="30" y="82" width="40" height="8" rx="4" fill="#d9a35f"/>`),
  box: svg(`<rect x="12" y="34" width="76" height="58" rx="8" fill="#0e635a"/><rect x="8" y="22" width="84" height="18" rx="6" fill="#f2be4e"/>
    <rect x="30" y="27" width="40" height="7" rx="3.5" fill="#5a3d2e"/><circle cx="50" cy="64" r="15" fill="#fffaf0"/>
    <text x="50" y="72" text-anchor="middle" font-size="22" font-weight="800" fill="#0e635a">?</text>`),
  marble: svg(`<circle cx="50" cy="50" r="42" fill="#ef775b"/><circle cx="50" cy="50" r="30" fill="#f2896f"/><circle cx="36" cy="34" r="11" fill="#ffd5c4"/>`)
};

// 우리 반 발표 순서: 모둠 티켓 · 추첨통 · 구슬 · 마이크
const GROUPS = ['1모둠', '2모둠', '3모둠', '4모둠'];
const DRAWN = [2, 0, 3, 1];   // 처음 뽑힌 순서: 3 → 1 → 4 → 2
const AGAIN = [1, 3, 0, 2];   // 다시 뽑은 순서: 2 → 4 → 1 → 3
const ticket = (g, attrs = '') => `<span class="sa-ticket" data-g="${g}" ${attrs}><b>${GROUPS[g]}</b></span>`;
const drawBox = (cls, attrs) => sprite('roulette-draw-box', `sa-box ${cls}`, fallback.box, attrs);
const marble = (cls, attrs) => sprite('roulette-marble', `sa-marble ${cls}`, fallback.marble, attrs);
const micArt = (cls, attrs) => sprite('roulette-microphone', `sa-rmic ${cls}`, fallback.mic, attrs);
// 1–4번째 칸에 뽑힌 모둠. from(k)이 있으면 그 자리(추첨통)에서 날아와 칸에 앉는다.
function orderList({ order = DRAWN, attrs = '', check = false, from = null, cls = '' } = {}) {
  return `<ol class="sa-order ${cls}" ${attrs}>${order.map((g, k) => {
    const [fx, fy] = from ? from(k) : [0, 0];
    return `<li style="--i:${k};--fx:${fx}cqw;--fy:${fy}cqh"${from ? ' data-from' : ''} ${M}><em>${k + 1}</em>${ticket(g)}${check
      ? `<span class="sa-tick" style="--i:${k}" ${M}>${icon.check}</span>` : ''}</li>`;
  }).join('')}</ol>`;
}
// 지금 발표할 모둠(크게)과 다음 모둠
const nowNext = (attrs = '', order = DRAWN) => `<div class="sa-nownext" ${attrs}>
  <div class="sa-now" ${M}><small>지금</small>${ticket(order[0])}</div>
  <div class="sa-next" ${M}><small>다음</small>${ticket(order[1], M)}</div></div>`;
// 명단 티켓이 추첨통 입구로 날아 들어간다(도착하면 사라짐).
const flyIn = (g, x, y, tx, ty, w = 26) =>
  `<span class="sa-fly-ticket" ${at(x, y, w, `--i:${g};--tx:${tx}cqw;--ty:${ty}cqh`)} ${M}>${ticket(g)}</span>`;

// 연결선. 장면 상자 전체를 덮는 0–100 좌표계에서 그리고, 끝에 화살촉을 단다.
function path(id, d, attrs = '', cls = '') {
  return `<svg class="sa-path ${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false" ${attrs}>
    <defs><mask id="${id}" maskUnits="userSpaceOnUse"><path d="${d}" pathLength="1" class="sa-path-reveal" ${M}/></mask></defs>
    <path d="${d}" class="sa-path-line" mask="url(#${id})"/>
  </svg>`;
}

// 예시 QR(21×21): 세 모서리의 찾기 무늬와 고정된 점 배열. 실제 주소를 담지는 않는다.
function qrSvg() {
  const n = 21;
  const finder = (x, y) => (x < 7 || x >= n - 7) && y < 7 || x < 7 && y >= n - 7;
  const cells = [];
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      let dark;
      if (finder(x, y)) {
        const lx = x < 7 ? x : x - (n - 7), ly = y < 7 ? y : y - (n - 7);
        const d = Math.max(Math.abs(lx - 3), Math.abs(ly - 3));
        dark = d !== 2;
      } else if ((x === 7 || y === 7) && (x < 8 || y < 8 || x > n - 9 || y > n - 9)) {
        dark = false;
      } else {
        dark = (x * 7 + y * 13 + x * y) % 5 < 2;
      }
      if (dark) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
  }
  return `<svg class="sa-svg sa-qrsvg" viewBox="-1 -1 23 23" aria-hidden="true" focusable="false"><rect x="-1" y="-1" width="23" height="23" fill="#fffaf0"/><g fill="#173a33">${cells.join('')}</g></svg>`;
}

const tap = (x, y, attrs = '', i = 0) => `<i class="sa-tap" ${at(x, y, 9, `--i:${i}`)} ${M} ${attrs}></i>`;
const sticker = (kind, x, y, w, attrs = '') => div(`sa-sticker sa-sticker--${kind}`, icon[kind], `${at(x, y, w)} ${M} ${attrs}`);

// 작은 앱 창
function appCard(body, title = '발표 순서 뽑기', note = '', attrs = '') {
  return div('sa-app sa-cut', `<div class="sa-app-bar"><i></i><i></i><i></i><b>${title}</b>${note ? `<em>${note}</em>` : ''}</div><div class="sa-app-body">${body}</div>`, attrs);
}
const drawButton = (label = '순서 뽑기') => `<b class="sa-draw-btn" ${M}>${label}</b>`;

// 9장 · 앱이 만들어지고 쓰이는 여섯 단계. 지그재그 길 위에 카드를 놓고, 단계마다 앱 카드가 두 칸씩 옮겨 간다.
const LIFE = [
  ['기획', img('workshop-scene-plan')],
  ['AI에 부탁', img('origin-speech')],
  ['실행·검증', img('origin-laptop')],
  ['수정', img('workshop-scene-request')],
  ['배포', icon.plane],
  ['사후 관리', img('workshop-scene-versions')]
];
const LIFE_W = 15;
const LIFE_AT = [[1, 46], [17.8, 8], [34.6, 46], [51.4, 8], [68.2, 46], [85, 8]];
const lifeCenter = (k) => [LIFE_AT[k][0] + LIFE_W / 2, LIFE_AT[k][1] + 24];
function lifeTrack() {
  const seg = (k) => {
    const [x1, y1] = lifeCenter(k), [x2, y2] = lifeCenter(k + 1);
    return `M${x1} ${y1} C${x1 + 8} ${y1}, ${x2 - 8} ${y2}, ${x2} ${y2}`;
  };
  const [lx1, ly1] = lifeCenter(5), [lx2, ly2] = lifeCenter(3);
  return `<svg class="sa-life-track" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    ${[0, 1, 2, 3, 4].map((k) => `<path class="sa-life-base" d="${seg(k)}"/>
    <path class="sa-life-run" d="${seg(k)}" pathLength="1" data-seg="${k}" ${M}/>`).join('')}
    <path class="sa-life-loop" d="M${lx1 - 3} ${ly1 - 22} C${lx1 - 6} -6, ${lx2 + 6} -6, ${lx2 + 3} ${ly2 - 22}" pathLength="1" ${M}/>
  </svg>`;
}
const lifeCard = ([label, art], k) => `<div class="sa-life sa-cut" ${at(LIFE_AT[k][0], LIFE_AT[k][1], LIFE_W)} data-st="${k}" data-pair="${Math.floor(k / 2)}" ${M}>
  <span class="sa-life-no"><em>${k + 1}</em><i>${icon.check}</i></span><span class="sa-life-now">지금</span>
  <div class="sa-life-art">${art}</div><b>${label}</b></div>`;
// 단계 a의 카드에서 b의 카드로 날아가 b의 위쪽 가운데에 앉는 앱 카드(오른쪽 위 ‘지금’ 표시와 겹치지 않는다)
const lifeToken = (step, label, a, b) => {
  const [xa, ya] = LIFE_AT[a], [xb, yb] = LIFE_AT[b];
  return `<span class="sa-life-token" ${at(xb + 2.6, yb - 7.5, 7, `--fx:${xa - xb}cqw;--fy:${ya - yb}cqh`)} data-only="${step}" ${M}><i></i><b>${label}</b></span>`;
};

// 22장 · 배포 → 다른 기기에서 주소 열기 → 피드백으로 고쳐 다시 배포
// 기기 화면: 배포 전에는 꺼져 있고, 주소를 열면 ‘지금 3모둠 · 다음 1모둠’이 뜬다. 다시 배포하면 ‘다음’ 글씨가 커진다.
const device = (cls, attrs) => div(`sa22-device ${cls} sa-cut`, `<div class="sa22-face">
  <span class="sa22-now"><small>지금</small>3모둠</span>
  <span class="sa22-next" ${M}><small>다음</small>1모둠</span>
  </div>`, attrs);
const stepLabel = (k, text, x, y, w) => `<span class="sa22-label" data-for="${k}" ${at(x, y, w)}><em>${k + 1}</em>${text}<small>지금</small></span>`;

// ── 장면 ───────────────────────────────────────────────
const scenes = {
  // 1장 · 사람의 부탁 → 말이 코드가 된다 → 실행한 타이머를 보고 ‘1분 남으면 색 바꾸기’를 다시 부탁한다
  1: () => `
    ${div('sa1-desk sa-cut-img', img('workshop-scene-plan'), `${at(0, 46, 36)} ${M} data-only="0"`)}
    ${sprite('origin-laptop', 'sa1-laptop sa-cut-img', fallback.laptop, `${at(38, 38, 56)} ${M} data-only="0"`)}
    ${div('sa1-ask sa-cut', `<small>나</small><b ${M}>5분 타이머를<br>만들어 줘.</b>`, `${at(2, 0, 68)} ${M} data-only="0"`)}
    <div class="sa-intro-flow" data-only="1">
      ${img('origin-speech', 'sa-intro-speech')}
      <span class="sa-intro-arrow" ${M} aria-hidden="true">→</span>
      <div class="sa-intro-code sa-code sa-cut">
        <div class="sa-code-bar"><i></i><i></i><i></i></div>
        ${lines(5, 'sa-code-line')}
      </div>
      <span class="sa-intro-prompt-label">내 말로 부탁</span>
      <span class="sa-intro-code-label">AI가 코드로</span>
    </div>
    ${appCard(`<b class="sa1-clock">05:00</b><span class="sa1-bar"><i></i></span><b class="sa-mini-btn">시작</b>`, '5분 타이머', 'v1', `${at(0, 0, 54)} ${M} data-only="2"`)}
    ${path('sa1n', 'M30 52 C 32 62, 38 66, 46 66', 'data-only="2"')}
    ${appCard(`<b class="sa1-clock sa1-clock--warn" ${M}>00:59</b><span class="sa1-bar sa1-bar--warn"><i></i></span>`, '5분 타이머', 'v2', `${at(40, 50, 54)} ${M} data-only="2"`)}
    ${chip('1분 남으면 색 바꾸기', 'sa-chip--gold sa1-bigger', `${at(58, 6, 40)} ${M} data-only="2"`)}`,

  // 3장(용어 ①) · 프롬프트 쪽지 → HTML·CSS·JS 세 재료 → 실행해서 v1, v2로 쌓기
  t1: () => `
    ${div('st1-prompt sa-cut', `<small>프롬프트</small><b ${M}>“5분 타이머를<br>만들어 줘.”</b>${lines(2, 'sa-write')}`, `${at(0, 6, 60)} ${M} data-only="0"`)}
    ${div('sa-plane', icon.plane, `${at(66, 18, 13)} ${M} data-only="0"`)}
    ${chip('부탁하는 글', 'sa-chip--dark', `${at(6, 78, 34)} data-only="0"`)}
    <div class="st1-stack" ${at(0, 0, 100)} data-only="1">${[['HTML', '글자 · 버튼', '&lt;button&gt;시작&lt;/button&gt;'], ['CSS', '색 · 크기', 'color: teal;'], ['JavaScript', '눌렀을 때', 'start()']].map(([name, role, code], i) =>
      `<div class="st1-layer sa-cut" style="--i:${i}" ${M}><b>${name}</b><span>${role}</span><code>${code}</code></div>`).join('')}</div>
    ${div('sa-run', icon.play, `${at(0, 30, 13)} ${M} data-only="2"`)}
    ${appCard(`<b class="sa1-clock">05:00</b>`, '5분 타이머', '실행', `${at(18, 4, 46)} ${M} data-only="2"`)}
    ${div('sa-ver sa-cut', 'v1', `${at(58, 50, 16, '--i:0')} ${M} data-only="2"`)}
    ${div('sa-ver sa-cut sa-ver--2', 'v2', `${at(78, 46, 16, '--i:1')} ${M} data-only="2"`)}
    ${chip('고칠 때마다 쌓이는 버전', 'sa-chip--gold', `${at(20, 86, 56)} data-only="2"`)}`,

  // 7장(용어 ②) · 늘 켜진 서버 → 주소와 QR → 노트북에서 서버로 올리고 휴대전화가 연다
  t2: () => `
    ${div('sa-server sa-cut-img st2-server', img('concept-backend'), `${at(30, 4, 40)} ${M}`)}
    ${div('st2-power', icon.power, `${at(62, 2, 10)} ${M} data-only="0"`)}
    ${chip('24시간 켜져 있음', 'sa-chip--dark', `${at(26, 82, 46)} data-only="0"`)}
    ${div('st2-url sa-cut', `${icon.link}<b>vibecoding.alluser.kr/<em>강의</em>/<em>앱</em></b>`, `${at(0, 66, 100)} ${M} data-only="1"`)}
    ${div('st2-qrtile sa-cut', qrSvg(), `${at(0, 8, 24)} ${M} data-only="1"`)}
    ${path('st2q', 'M26 30 C 40 50, 66 46, 78 30', 'data-only="1"')}
    ${div('sa-phone st2-phone sa-cut', `<div class="sa-phone-face"><span class="st2-scan" ${M}>${qrSvg()}</span></div>`, `${at(78, 0, 20)} ${M} data-only="1"`)}
    ${sprite('origin-laptop', 'st2-laptop sa-cut-img', fallback.laptop, `${at(0, 18, 26)} ${M} data-only="2"`)}
    ${path('st2a', 'M24 34 C 28 18, 32 14, 34 14', 'data-only="2"')}
    ${div('sa-plane', icon.plane, `${at(20, 6, 9)} ${M} data-only="2"`)}
    ${path('st2b', 'M68 20 C 74 20, 80 28, 82 40', 'data-only="2"')}
    ${div('sa22-device st2-device sa-cut', `<div class="sa22-face"><span class="sa22-now"><small>지금</small>05:00</span></div>`, `${at(78, 26, 20)} ${M} data-only="2"`)}
    ${chip('올리기 = 배포', 'sa-chip--gold', `${at(4, 80, 32)} data-only="2"`)}
    ${chip('주소로 열기', 'sa-chip--line', `${at(62, 80, 32)} data-only="2"`)}`,

  // 15장 · 네 분류의 템플릿 카드 → 쓰는 장면 → 실명 대신 모둠 번호
  kit: () => `
    <div class="skit-grid" ${at(0, 0, 100)}>${[['순서·뽑기', icon.refresh, '발표 순서 · 자리 · 모둠'], ['시간', icon.sun, '타이머 · 발표 알림 · D-day'], ['확인·참여', icon.check, '퀴즈 · 준비물 · 점수판'], ['안내', icon.book, '수업 안내판 · 활동 단계']].map(([name, art, sub], i) =>
      `<div class="skit-card sa-cut${i === 0 ? ' is-picked' : ''}" style="--i:${i}" ${M}><span class="skit-icon">${art}</span><b>${name}</b><small>${sub}</small></div>`).join('')}</div>
    ${tap(6, 6, 'data-only="0"')}
    ${chip('칠판에 함께', 'sa-chip--dark', `${at(4, 84, 30)} ${M} data-only="1"`)}
    ${chip('각자 휴대전화', 'sa-chip--line', `${at(40, 84, 34)} ${M} data-only="1"`)}
    ${div('sa-roster sa-cut skit-roster', `<b>명단</b>${GROUPS.map((_, g) => ticket(g, `style="--i:${g}" ${M}`)).join('')}`, `${at(62, 30, 36)} ${M} data-only="2"`)}
    ${sticker('check', 88, 24, 10, 'data-only="2"')}
    ${chip('실명 대신 모둠 번호', 'sa-chip--gold', `${at(0, 84, 46)} data-only="2"`)}`,

  // 2장 · 카파시의 글 → 말로 고치고 바로 실행 → vibe라는 이름
  2: () => `
    ${sprite('origin-mic', 'sa-hero sa-hero--mic sa-cut-img', fallback.mic, `${at(58, 0, 36)} ${M}`)}
    ${div('sa-cal sa-cut', '<b>2025</b><strong>2월</strong><span>주말 프로젝트</span>', `${at(0, 0, 30)} ${M} data-only="0"`)}
    ${div('sa-post sa-cut', `<div class="sa-post-head"><i class="sa-avatar"></i><b>안드레이 카파시</b></div>${lines(3)}`, `${at(4, 50, 42)} ${M} data-only="0"`)}
    <div class="sa-waves" ${at(36, 22, 18)} data-only="1">${[0, 1, 2].map((i) => `<i style="--i:${i}" ${M}></i>`).join('')}</div>
    ${div('sa-code sa-code--blur sa-cut', `<div class="sa-code-bar"><i></i><i></i><i></i></div><div class="sa-scroll" ${M}>${lines(9, 'sa-code-line')}</div>`, `${at(0, 0, 36)} ${M} data-only="1"`)}
    ${chip('말로 수정 요청', 'sa-chip--dark', `${at(2, 41, 30)} data-only="1"`)}
    ${div('sa-run', icon.play, `${at(14, 52, 10)} ${M} data-only="1"`)}
    ${div('sa-game sa-cut-img', img('intro-era-game'), `${at(0, 62, 40)} ${M} data-only="1"`)}
    <div class="sa-vibe" ${at(0, 8, 52)} data-only="2">${['v', 'i', 'b', 'e'].map((c, i) =>
      `<b style="--i:${i}" ${M}>${c}</b>`).join('')}<small ${M}>coding</small></div>
    ${path('sa2a', 'M22 70 C 30 92, 70 96, 84 76', 'data-only="2"')}
    ${chip('결과를 보고 → 다시 말하기', 'sa-chip--gold', `${at(2, 58, 46)} data-only="2"`)}`,

  // 3장 · QR 비추기 → 코드와 별명 → 강사와 같은 장
  3: () => `
    ${div('sa-screen sa-cut', `<div class="sa-screen-face"><b>03</b>${lines(2)}<span class="sa-thumb-btn"></span></div><i class="sa-screen-stand"></i>`, `${at(46, 4, 52)} ${M} data-in="2"`)}
    <div class="sa-sync" ${at(30, 42, 34)} data-only="2">${[0, 1, 2].map((i) => `<i style="--i:${i}" ${M}></i>`).join('')}</div>
    ${div('sa-phone sa-cut', `
      <div class="sa-phone-face" data-only="0"><div class="sa-qr" ${M}></div><i class="sa-scan" ${M}></i></div>
      <div class="sa-phone-face" data-only="1"><b class="sa-phone-label">수업 코드</b><div class="sa-digits">${Array.from({ length: 6 }, (_, i) =>
        `<span style="--i:${i}"><i ${M}></i></span>`).join('')}</div><b class="sa-phone-label">별명</b><span class="sa-nick"><i ${M}></i></span></div>
      <div class="sa-phone-face sa-phone-face--slide" data-only="2"><b>03</b>${lines(2)}<span class="sa-thumb-btn"></span></div>`, `${at(10, 14, 30)} ${M}`)}
    ${sticker('check', 30, 12, 10, 'data-only="0"')}
    ${chip('QR 비추기', 'sa-chip--dark', `${at(6, 86, 26)} data-only="0"`)}
    ${chip('코드 · 별명', 'sa-chip--gold', `${at(6, 86, 26)} data-only="1"`)}
    ${chip('강사와 같은 장', 'sa-chip--dark', `${at(50, 72, 34)} data-only="2"`)}`,

  // 4장 · 실제 룰렛 GIF가 무대를 모두 쓰므로 그림을 두지 않는다(예전 전경도 감춘다).
  4: () => '',

  // 5장 · (영상 위 오른쪽 띠) 화면의 재료 → 코인 +1 → 기록
  5: () => `
    <div class="sa-blocks" ${at(34, 8, 60)} data-only="0">${['HTML', 'CSS', 'JS'].map((t, i) =>
      `<b style="--i:${i}" ${M}>${t}</b>`).join('')}</div>
    ${div('sa-coin', icon.coin, `${at(70, 4, 13)} ${M} data-only="1"`)}
    ${chip('+1', 'sa-chip--gold sa-plus', `${at(86, 14, 10)} ${M} data-only="1"`)}
    ${div('sa-save sa-cut', '<b>코인 03</b><b>레벨 02</b>', `${at(62, 6, 32)} ${M} data-only="2"`)}`,

  // 6장 · 프런트엔드: 방향키 → 캐릭터 이동 / 보내기 → 말풍선 / 순서 뽑기 → 발표 순서
  6: () => `
    ${div('sa-monitor sa-cut', `
      <div class="sa-mon-face sa-mon-face--game" data-only="0">
        <div class="sa-ground">${Array.from({ length: 6 }, () => '<i></i>').join('')}</div>
        <span class="sa-hero-block" ${M}><i></i><i></i></span><span class="sa-puff" ${M}></span>
        <span class="sa-mon-coin">${icon.coin}</span></div>
      <div class="sa-mon-face sa-mon-face--chat" data-only="1">
        <span class="sa-bub sa-bub--ai">${lines(2)}</span>
        <span class="sa-bub sa-bub--me" ${M}>${lines(2)}</span>
        <div class="sa-composer"><span>${lines(1)}</span><b class="sa-send" ${M}>보내기</b></div></div>
      <div class="sa-mon-face sa-mon-face--app" data-only="2">
        <b class="sa1-clock sa6-clock" ${M}>04:59</b>
        ${drawButton('시작')}</div>
      <i class="sa-mon-neck"></i><i class="sa-mon-foot"></i>`, `${at(4, 0, 64)} ${M}`)}
    ${div('sa-keycap', icon.key, `${at(78, 52, 16)} ${M} data-only="0"`)}
    ${tap(60, 56, 'data-only="1"')}
    ${tap(10, 6, 'data-only="2"')}
    ${chip('방향키 → 이동', 'sa-chip--dark', `${at(70, 84, 30)} data-only="0"`)}
    ${chip('보내기 → 말풍선', 'sa-chip--dark', `${at(70, 84, 30)} data-only="1"`)}
    ${chip('시작 → 1초씩', 'sa-chip--gold', `${at(70, 6, 30)} data-only="2"`)}
    ${chip('브라우저가 계산', 'sa-chip--line', `${at(70, 84, 30)} data-only="2"`)}`,

  // 7장 · 백엔드: 요청 → 규칙 → 처리 / 코인 +1 / AI에 전하기
  7: () => `
    ${div('sa-mini-mon sa-cut', `<div>${lines(2)}</div>`, at(0, 32, 22))}
    ${div('sa-server sa-cut-img', img('concept-backend'), `${at(30, 26, 38)} ${M}`)}
    ${div('sa-gear', icon.gear, `${at(56, 20, 11)} ${M}`)}
    ${chip('백엔드', 'sa-chip--dark', at(39, 84, 18))}
    ${div('sa-envelope', '<i></i>', `${at(34, 40, 10)} ${M} data-only="0"`)}
    ${div('sa-rule sa-cut', `<b>규칙</b><span><i></i>${icon.check}</span><span><i></i>${icon.check}</span><span><i></i>${icon.check}</span>`, `${at(72, 22, 26)} ${M} data-out="2"`)}
    ${div('sa-coin sa-coin--fly', icon.coin, `${at(36, 40, 8)} ${M} data-only="1"`)}
    ${div('sa-counter sa-cut', `<small>코인</small><span class="sa-flip"><b class="sa-old" ${M}>02</b><b class="sa-new" ${M}>03</b></span>`, `${at(74, 64, 22)} ${M} data-only="1"`)}
    ${div('sa-solar sa-cut', '<b>AI</b>', `${at(76, 0, 18)} ${M} data-only="2"`)}
    ${path('sa7a', 'M60 34 C 66 22, 70 16, 74 14', 'data-only="2"')}
    ${div('sa-slip sa-cut', lines(2), `${at(60, 30, 10)} ${M} data-only="2"`)}
    ${div('sa-format sa-cut', ['HTML', 'CSS', 'JavaScript', '안전 검사'].map((t, i) =>
      `<span style="--i:${i}" ${M}>${icon.check}${t}</span>`).join(''), `${at(72, 40, 26)} ${M} data-only="2"`)}`,

  // 8장 · 데이터베이스: 적기 → 꺼내기 → 새로고침해도 v1·v2
  8: () => `
    ${div('sa-game-screen sa-cut', `
      <div class="sa-gs-face" data-only="0"><b>코인 03 · 레벨 02</b></div>
      <div class="sa-gs-face sa-gs-face--off" data-only="1"><span class="sa-power">${icon.power}</span><b class="sa-gs-score" ${M}>03 · 02</b></div>
      <div class="sa-gs-face sa-gs-face--browser" data-only="2"><span class="sa-refresh" ${M}>${icon.refresh}</span><b>내 앱</b></div>`, `${at(0, 16, 36)} ${M}`)}
    ${div('sa-drawer sa-cut-img', img('concept-database'), `${at(48, 18, 46)} ${M}`)}
    ${chip('데이터베이스', 'sa-chip--dark', at(56, 88, 30))}
    ${div('sa-record sa-cut sa-record--fly', '<b>03 · 02</b>', `${at(8, 30, 20)} ${M} data-only="0"`)}
    ${div('sa-record sa-cut sa-record--filed', '<b>03 · 02</b>', `${at(62, 22, 18)} ${M} data-only="0"`)}
    ${div('sa-record sa-cut sa-record--up', '<b>03 · 02</b>', `${at(62, 22, 18)} ${M} data-only="1"`)}
    ${div('sa-ver sa-cut', 'v1', `${at(56, 4, 14, '--i:0')} ${M} data-only="2"`)}
    ${div('sa-ver sa-cut sa-ver--2', 'v2', `${at(74, 2, 14, '--i:1')} ${M} data-only="2"`)}`,

  // 9장 · 기획 → AI에 부탁 / 실행·검증 → 수정 / 배포 → 사후 관리 (여섯 단계를 늘 펼쳐 둔다)
  9: () => `
    ${lifeTrack()}
    ${LIFE.map(lifeCard).join('')}
    ${lifeToken(0, '부탁문', 0, 1)}
    ${lifeToken(1, 'v2', 2, 3)}
    ${lifeToken(2, '주소', 4, 5)}
    ${chip('피드백 → 다시 수정', 'sa-chip--coral sa-life-loop-tag', `${at(62, 0, 24)} ${M} data-only="2"`)}`,

  // 10장 · 네 모둠 명단 → 추첨통에 모두 넣기 → 한 번 뽑힌 티켓은 빼 두기
  10: () => `
    ${div('sa-roster sa-cut', `<b>우리 반 명단</b>${GROUPS.map((_, g) => ticket(g, `style="--i:${g}" ${M}`)).join('')}`, `${at(0, 0, 34)} ${M} data-only="0"`)}
    ${drawBox('sa-box--big', `${at(42, 2, 56)} ${M}`)}
    ${GROUPS.map((_, g) => flyIn(g, 4, 20 + g * 15, 50, 4 - g * 15, 24)).join('')}
    ${div('sa-tray sa-cut', `<b>뽑힌 순서</b><div class="sa-slots"><span class="sa-first" style="--fx:46cqw;--fy:20cqh" ${M}>${ticket(DRAWN[0])}</span><i></i><i></i><i></i></div>`, `${at(0, 0, 46)} ${M} data-only="2"`)}
    ${chip('남은 티켓 3장', 'sa-chip--gold', `${at(4, 62, 30)} data-only="2"`)}`,

  // 11장 · 채팅에 부탁 → AI가 만드는 중 → 순서 뽑기 앱 v1
  11: () => `
    ${div('sa-chips-row', ['우리 반 발표 순서', '활동 타이머'].map((t, i) =>
      `<span class="sa-ex${i === 0 ? ' is-picked' : ''}" ${M}>${t}</span>`).join(''), `${at(0, 0, 70)} data-only="0"`)}
    ${tap(8, 0, 'data-only="0"')}
    ${div('sa-slip sa-slip--big sa-cut', lines(4, 'sa-write'), `${at(2, 18, 52)} ${M} data-only="0"`)}
    ${div('sa-plane', icon.plane, `${at(58, 34, 10)} ${M} data-only="0"`)}
    ${div('sa-solar-box sa-cut', `<b>AI</b><span class="sa-gear-in" ${M}>${icon.gear}</span><span class="sa-dots"><i></i><i></i><i></i></span>`, `${at(44, 14, 44)} ${M} data-only="1"`)}
    ${div('sa-slip sa-cut sa-slip--into', lines(3), `${at(4, 8, 30)} ${M} data-only="1"`)}
    ${appCard(`${drawBox('sa-box--card', M)}${drawButton()}`, '우리 반 발표 순서', 'v1', `${at(2, 0, 48)} ${M} data-only="2"`)}
    ${div('sa-stamp', 'v1', `${at(44, -4, 15)} ${M} data-only="2"`)}
    ${micArt('sa-rmic--side', `${at(66, 6, 30)} ${M} data-only="2"`)}`,

  // 12장 · 명단 네 장 → 추첨통에서 무작위로 섞기 → 모둠마다 한 번씩 나온 순서 확인
  12: () => `
    <div class="sa-roster-row" ${at(0, 0, 100)} data-only="0">${GROUPS.map((_, g) => ticket(g, `style="--i:${g}" ${M}`)).join('')}</div>
    ${drawBox('sa-box--mix', `${at(2, 22, 44)} ${M}`)}
    ${GROUPS.map((_, g) => flyIn(g, 1 + g * 25, 1, 16 - g * 25, 32, 22)).join('')}
    ${[0, 1, 2].map((i) => marble('sa-marble--bounce', `${at(6 + i * 13, 8, 10, `--i:${i}`)} ${M} data-only="1"`)).join('')}
    ${div('sa-mix', icon.refresh, `${at(52, 30, 14)} ${M} data-only="1"`)}
    ${orderList({ attrs: `${at(56, 12, 42)} data-only="2"`, check: true, from: (k) => [-32, 36 - k * 11] })}
    ${chip('무작위로 섞기', 'sa-chip--dark', `${at(50, 66, 34)} data-only="1"`)}
    ${chip('모둠마다 한 번씩', 'sa-chip--gold', `${at(58, 80, 38)} data-only="2"`)}`,

  // 13장 · (오른쪽 위 띠) “지금 발표할 모둠과 다음 모둠을 크게 보여 줘.” → 지금 3모둠 · 다음 1모둠 → ‘다음 발표’로 1모둠 · 4모둠
  13: () => `
    ${path('sa13a', 'M2 80 C 14 30, 30 90, 50 44', 'data-only="0"')}
    ${div('sa-plane', icon.plane, `${at(52, 10, 12)} ${M} data-only="0"`)}
    ${chip('지금 · 다음을 크게', 'sa-chip--dark', `${at(0, 2, 40)} data-only="0"`)}
    ${nowNext(`${at(0, 6, 76)} data-only="1"`)}
    ${nowNext(`${at(0, 6, 76)} data-only="2"`, [DRAWN[1], DRAWN[2]])}
    <span class="sa-done" ${at(0, 24, 20)} data-only="2" ${M}>${ticket(DRAWN[0])}</span>
    ${micArt('sa-rmic--strip', `${at(80, 0, 18)} ${M}`)}`,

  // 14장 · 쉬기 → 자주 듣는 질문 → 두 가지 경우
  14: () => `
    ${div('sa-clock sa-cut-img', img('workshop-classroom-clock'), `${at(6, 0, 88)} ${M}`)}
    <svg class="sa-arc" viewBox="0 0 100 100" ${at(2, -3, 96)} data-only="1" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="60" ${M}/></svg>
    ${div('sa-mug', `${icon.mug}<span class="sa-steam">${[0, 1, 2].map((i) => `<i style="--i:${i}" ${M}></i>`).join('')}</span>`, `${at(30, 66, 40)} ${M} data-only="0"`)}
    ${div('sa-say sa-cut', `<b>①</b>${lines(2)}`, `${at(0, 64, 60)} ${M} data-only="2"`)}
    ${div('sa-say sa-say--2 sa-cut', `<b>②</b>${lines(2)}`, `${at(36, 82, 62)} ${M} data-only="2"`)}`,

  // 15장 · 교과별 발표 순서 공개: 국어 마이크 넘기기 → 과학 구슬 번호 → 공연 등장 순서
  15: () => `
    ${nowNext(`${at(0, 10, 54)} data-only="0"`)}
    ${micArt('sa-rmic--pass', `${at(56, 0, 34)} ${M} data-only="0"`)}
    ${chip('국어 · 마이크를 다음 모둠에', 'sa-chip--dark', `${at(0, 88, 56)} data-only="0"`)}
    ${marble('sa-marble--roll', `${at(0, 18, 30)} ${M} data-only="1"`)}
    ${orderList({ attrs: `${at(38, 4, 50)} data-only="1"` })}
    ${chip('과학 · 실험대 발표 순서', 'sa-chip--dark', `${at(0, 88, 50)} data-only="1"`)}
    ${div('sa-video sa-cut', `<div class="sa-stage"><i class="sa-curtain"></i><i class="sa-curtain sa-curtain--r"></i><span class="sa-actor" ${M}></span></div>
      <div class="sa-timeline">${DRAWN.map((g, k) => `<i class="sa-cue" style="left:${12 + k * 24}%" data-g="${g}"></i>`).join('')}<b class="sa-playhead" ${M}></b></div>
      <div class="sa-cue-names">${DRAWN.map((g, k) => ticket(g, `style="--i:${k}" ${M}`)).join('')}</div>`, `${at(2, 0, 76)} ${M} data-only="2"`)}
    ${chip('공연 · 무대 등장 순서', 'sa-chip--dark', `${at(0, 90, 46)} data-only="2"`)}`,

  // 16장 · 명단 → 뽑는 규칙(한 번씩 · 무작위) → 공개 방식(지금 · 다음)
  16: () => `
    ${div('sa-roster sa-cut', `<b>명단</b>${GROUPS.map((_, g) => ticket(g, `style="--i:${g}" ${M}`)).join('')}`, `${at(0, 0, 34)} ${M}`)}
    ${div('sa-rulecard sa-cut', `<b>뽑는 규칙</b><span style="--i:0" ${M}>${icon.check}한 번씩</span><span style="--i:1" ${M}>${icon.check}무작위로</span>`, `${at(38, 2, 32)} ${M} data-in="1"`)}
    ${drawBox('sa-box--mid', `${at(74, 0, 26)} ${M} data-in="1"`)}
    ${nowNext(`${at(30, 58, 66)} data-in="2"`)}`,

  // 17장 · 예시 불러오기 → 내 말로 바꾸기 → 보내고 v1
  17: () => `
    ${div('sa-composer-card sa-cut', `
      <div class="sa-chips-row">${['우리 반 발표 순서', '활동 타이머', '단어 퀴즈', '수업 안내판'].map((t, i) =>
        `<span class="sa-ex${i === 0 ? ' is-picked' : ''}" ${M}>${t}</span>`).join('')}</div>
      <div class="sa-input">${lines(3, 'sa-write')}<i class="sa-mine" style="--i:0" ${M}></i><i class="sa-mine" style="--i:1" ${M}></i></div>
      <b class="sa-send" ${M}>보내기</b>`, `${at(0, 6, 72)} ${M}`)}
    ${tap(4, 8, 'data-only="0"')}
    ${div('sa-pencil', icon.pencil, `${at(34, 34, 12)} ${M} data-only="1"`)}
    ${div('sa-plane', icon.plane, `${at(56, 66, 10)} ${M} data-only="2"`)}
    ${div('sa-v1 sa-cut', `<b>v1</b>${drawBox('sa-box--tiny', '')}`, `${at(76, 2, 22)} ${M} data-only="2"`)}
    ${chip('내 수업의 말로', 'sa-chip--line', `${at(30, 88, 44)} data-only="1"`)}`,

  // 18장 · 순서 뽑기 → 다시 뽑기 → 모둠마다 한 번씩인지 확인
  18: () => `
    ${appCard(`${drawButton()}${orderList({ cls: 'sa-order--a' })}${orderList({ order: AGAIN, check: true, cls: 'sa-order--b' })}`, '내 앱', 'v1', `${at(0, 2, 56)} ${M}`)}
    ${tap(6, 16, 'data-only="0"')}
    ${tap(6, 16, 'data-only="1"')}
    ${drawBox('sa-box--side', `${at(62, 30, 36)} ${M}`)}
    ${div('sa-code s18-code sa-cut', `<div class="s18-tabs"><b class="is-on">HTML</b><b>CSS</b><b>JS</b></div>${lines(10, 'sa-code-line')}`, `${at(0, 2, 56)} ${M} data-only="1"`)}
    ${chip('코드 보기', 'sa-chip--dark', `${at(64, 6, 28)} data-only="1"`)}
    ${chip('빠진 모둠 없음', 'sa-chip--gold', `${at(62, 6, 36)} data-only="2"`)}`,

  // 19장 · 화면 건네기 → 고칠 점 보내기 → 같은 버튼 다시
  19: () => `
    ${div('sa-colleagues sa-cut-img', img('workshop-colleagues'), `${at(12, 32, 70)} ${M}`)}
    ${div('sa-handphone sa-cut', `<span class="s19-qr">${qrSvg()}</span>`, `${at(66, 46, 11)} ${M} data-only="0"`)}
    ${chip('QR로 주소 건네기', 'sa-chip--dark', `${at(0, 4, 36)} data-only="0"`)}
    ${div('sa-bubble-note sa-cut', lines(2), `${at(0, 2, 40)} ${M} data-only="1"`)}
    ${div('sa-plane', icon.plane, `${at(40, 6, 9)} ${M} data-only="1"`)}
    <div class="sa-vflip" ${at(56, 0, 32)} data-only="2"><b class="sa-vflip-old" ${M}>v1</b><b class="sa-vflip-new" ${M}>v2</b></div>
    ${sticker('check', 88, 2, 10, 'data-only="2"')}`,

  // 20장 · v1 전체 목록 → v2 지금·다음 → 바꾼 이유 한 줄
  20: () => `
    ${div('sa-vcard sa-cut', `<b>v1</b><span class="sa-mini-list">${DRAWN.map((g) => ticket(g)).join('')}</span>`, `${at(0, 4, 46)} ${M}`)}
    ${div('sa-vcard sa-vcard--2 sa-cut', `<b>v2</b>${nowNext()}`, `${at(42, 12, 56)} ${M}`)}
    ${chip('같은 주소에 다시 배포', 'sa-chip--gold', `${at(2, 62, 50)} ${M} data-only="0"`)}
    ${div('sa-lens', icon.lens, `${at(56, 40, 16)} ${M} data-only="1"`)}
    ${div('sa-memo sa-cut', `<b>바꾼 이유</b><i class="sa-memo-line" ${M}></i>`, `${at(10, 74, 72)} ${M} data-in="2"`)}
    ${div('sa-pencil', icon.pencil, `${at(64, 72, 12)} ${M} data-only="2"`)}`,

  // 21장 · 발표 화면으로 모이기 → 발표할 선생님 소개 → 마이크가 다음 모둠으로
  21: () => `
    ${div('sa-big sa-cut', `<div class="sa-big-face"><div class="s21-gallery" data-only="0">${['우리 반 발표 순서', '활동 타이머', '단어 퀴즈', '수업 안내판'].map((t, i) =>
      `<span style="--i:${i}" ${M}><i></i>${t}</span>`).join('')}</div>${nowNext('data-in="1"')}</div><i class="sa-mon-neck"></i>`, `${at(14, 6, 64)} ${M}`)}
    ${[[-2, 0], [86, 2], [-4, 66], [88, 62], [46, 84]].map(([x, y], i) =>
      div('sa-mini-phone sa-cut', '', `${at(x, y, 8, `--i:${i};--tx:${46 - x}cqw;--ty:${30 - y}cqh`)} ${M} data-only="0"`)).join('')}
    ${div('sa-beam', '', `${at(64, -6, 36)} data-only="1"`)}
    ${div('sa-presenter sa-cut', '<span class="sa-avatar"></span><b>발표 선생님</b>', `${at(70, 58, 30)} ${M} data-only="1"`)}
    ${micArt('sa-rmic--hand', `${at(74, 6, 24)} ${M} data-only="2"`)}
    ${[[6, 10], [8, 70]].map(([x, y], i) => div('sa-react sa-cut', '!', `${at(x, y, 8, `--i:${i}`)} ${M} data-only="2"`)).join('')}`,

  // 22장 · 배포 → 다른 기기에서 주소 열기 → 피드백으로 고쳐 다시 배포 (고리)
  22: () => `
    ${path('sa22a', 'M26 44 C 30 20, 36 12, 41 12', 'data-in="0"')}
    ${path('sa22b', 'M61 12 C 68 12, 72 18, 74 26', 'data-in="1"')}
    ${path('sa22c', 'M76 84 C 62 102, 32 102, 18 84', 'data-only="2"', 'sa-path--coral')}
    ${sprite('origin-laptop', 'sa22-laptop', fallback.laptop, `${at(0, 22, 28)} ${M}`)}
    ${div('sa22-web sa-cut', `<span class="sa22-globe" ${M}><i></i><i></i></span><span class="sa22-qr">${qrSvg()}</span><span class="sa22-link">${icon.link}<b>우리 반 발표 순서</b></span>`, `${at(41, 0, 20)} ${M}`)}
    ${div('sa-plane sa22-plane', icon.plane, `${at(46, 4, 7)} ${M} data-only="0"`)}
    ${[0, 1].map((i) => `<span class="sa22-linkfly" ${at(48, 26, 10, `--i:${i};--tx:${[24, 38][i]}cqw;--ty:${[22, 4][i]}cqh`)} data-only="1" ${M}>${icon.link}</span>`).join('')}
    ${device('sa22-phone', `${at(69, 24, 10)} ${M}`)}
    ${device('sa22-screen', `${at(81, 12, 19)} ${M}`)}
    ${div('sa22-note sa-cut', '<b>교실 뒤에서</b>다음 모둠이 잘 안 보여요', `${at(8, 0, 24)} ${M} data-only="2"`)}
    ${stepLabel(0, '배포', 2, 86, 22)}
    ${stepLabel(1, '다른 기기에서 열기', 64, 86, 34)}
    ${stepLabel(2, '써 본 사람의 의견', 31, 86, 32)}`,
};

/** 장면 이름(deck.js의 art 키)을 받아 그림 마크업을 돌려준다. 그림이 없는 장은 빈 문자열. */
export function stageIllustration(key) {
  const scene = scenes[key];
  if (!scene) return '';
  return `<div class="sa sa--s${key}" data-stage-art="${key}" aria-hidden="true">${scene()}</div>`;
}
