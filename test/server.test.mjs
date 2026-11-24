import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { APP_CSP, createApp, reservedSlugs } from '../server/app.mjs';
import { loadConfig, normalizeBaseUrl, normalizePublicUrl } from '../server/config.mjs';
import { openStore } from '../server/db.mjs';
import { extractHtml, htmlTitle, PRACTICE_NOTICE, violations } from '../server/html-rules.mjs';
import { detectKind, legacyAppHtml, mockApp } from '../server/mock-apps.mjs';
import { blockedReason, redact } from '../server/safety.mjs';
import { checkModelHtml, createLimiter, ValidationError } from '../server/upstage.mjs';
import { PRACTICE_TEMPLATES, ROULETTE_EXAMPLE, ROULETTE_REQUEST, TEMPLATE_GROUPS } from '../public/practice-templates.js';

const PASSWORD = 'test-host-pw';
const appHtml = (title, text = '좋아요') => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>${title}</title>
<style>body{font:20px sans-serif}</style></head>
<body><h1>${title}</h1><button id="b">고르기</button><p id="o"></p>
<script>document.getElementById('b').onclick = () => { document.getElementById('o').textContent = '${text}'; };</script>
</body></html>`;
const SAMPLE_HTML = appHtml('토론 근거 점검기');

function makeFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'vibe-server-test-'));
  const publicDir = join(dir, 'public');
  mkdirSync(join(publicDir, 'media'), { recursive: true });
  writeFileSync(join(publicDir, 'index.html'), '<!doctype html><title>연수</title>');
  writeFileSync(join(publicDir, 'deck.js'), 'export const ok = 1;');
  writeFileSync(join(publicDir, '.secret'), 'hidden');
  writeFileSync(join(publicDir, 'media', 'clip.mp4'), Buffer.from('0123456789abcdef'));
  writeFileSync(join(dir, 'outside.txt'), 'outside');
  return { dir, publicDir, dataDir: join(dir, 'data') };
}

/** 가짜 Upstage. 호출 기록을 남기고 handler가 응답을 정한다. */
function fakeUpstage(handler) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const call = { url, headers: init.headers, body: JSON.parse(init.body) };
    calls.push(call);
    const result = await handler(call, calls.length);
    if (result instanceof Response) return result;
    return Response.json({ choices: [{ message: { role: 'assistant', content: result }, finish_reason: 'stop' }] });
  };
  return { calls, fetchImpl };
}

async function start(overrides = {}, fetchImpl) {
  const fx = overrides.fixture ?? makeFixture();
  const config = loadConfig({
    HOST_PASSWORD: PASSWORD,
    UPSTAGE_API_KEY: 'test-key-not-real',
    UPSTAGE_BASE_URL: 'https://upstage.example/v1/',
    UPSTAGE_RETRY_BASE_MS: '0',
    DATA_DIR: fx.dataDir,
    PUBLIC_DIR: fx.publicDir,
    PORT: '0',
    ...overrides.env,
  });
  const app = createApp({ config, fetchImpl: fetchImpl ?? (async () => { throw new Error('unexpected fetch'); }) });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return { app, base, fx, config };
}

async function stop(ctx) {
  await ctx.app.close();
  rmSync(ctx.fx.dir, { recursive: true, force: true });
}

/** 쿠키를 기억하는 간단한 브라우저 흉내. */
function client(base) {
  let cookie = '';
  async function request(method, path, body, headers = {}) {
    const res = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* 정적 파일 */ }
    return { status: res.status, json, text, headers: res.headers, setCookie: set };
  }
  return {
    get: (p, h) => request('GET', p, undefined, h),
    post: (p, b, h) => request('POST', p, b ?? {}, h),
    raw: request,
    get cookie() { return cookie; },
  };
}

const rid = (n) => `req-${String(n).padStart(6, '0')}-${Math.random().toString(36).slice(2, 8)}`;

async function hostAndParticipant(base, nickname = '김선생') {
  const host = client(base);
  const h = await host.post('/api/host', { password: PASSWORD });
  assert.equal(h.status, 200);
  const p = client(base);
  const j = await p.post('/api/join', { code: h.json.room.code, nickname });
  assert.equal(j.status, 200, j.text);
  return { host, p, code: h.json.room.code, me: j.json.me };
}

// ── 단위 ───────────────────────────────────────────────
describe('설정과 검사 함수', () => {
  test('UPSTAGE_BASE_URL 끝을 /v1으로 맞추고 PUBLIC_URL은 origin만 쓴다', () => {
    assert.equal(normalizeBaseUrl(''), 'https://api.upstage.ai/v1');
    assert.equal(normalizeBaseUrl('https://api.upstage.ai'), 'https://api.upstage.ai/v1');
    assert.equal(normalizeBaseUrl('https://api.upstage.ai/v1/chat/completions'), 'https://api.upstage.ai/v1');
    assert.throws(() => normalizeBaseUrl('ftp://x'));
    assert.equal(normalizePublicUrl(''), null);
    assert.equal(normalizePublicUrl('https://vibecoding.alluser.kr/'), 'https://vibecoding.alluser.kr');
    assert.throws(() => normalizePublicUrl('vibecoding'));
    assert.equal(loadConfig({ PUBLIC_URL: 'https://vibecoding.alluser.kr' }).publicUrl, 'https://vibecoding.alluser.kr');
  });

  test('모델은 solar-pro4로 고정하고, 키가 없거나 PRACTICE_MODE=1이면 연습 모드', () => {
    assert.equal(loadConfig({ UPSTAGE_SOLAR_MODEL: 'solar-pro4' }).model, 'solar-pro4');
    assert.throws(() => loadConfig({ UPSTAGE_SOLAR_MODEL: 'solar-pro2' }), /solar-pro4/);
    assert.equal(loadConfig({}).practice, true);
    assert.equal(loadConfig({ UPSTAGE_API_KEY: 'k', PRACTICE_MODE: '1' }).practice, true);
    assert.equal(loadConfig({ UPSTAGE_API_KEY: 'k', PRACTICE_MODE: '0' }).practice, false);
    assert.equal(loadConfig({}).port, 3210);
  });

  test('단일 HTML 검사: 인라인 style/script만 통과', () => {
    assert.deepEqual(violations(SAMPLE_HTML), []);
    const cases = {
      '외부 script': SAMPLE_HTML.replace('<script>', '<script src="https://cdn.example/x.js"></script><script>'),
      '네트워크 API': SAMPLE_HTML.replace("document.getElementById('b')", "fetch('/x'); document.getElementById('b')"),
      '브라우저 영구 저장소': SAMPLE_HTML.replace("document.getElementById('b')", "localStorage.setItem('a', 1); document.getElementById('b')"),
      '이모지 그림·장식': SAMPLE_HTML.replace('고르기', '고르기 🎉'),
      '단일 HTML doctype 필요': SAMPLE_HTML.replace('<!doctype html>', ''),
      'CSS import': SAMPLE_HTML.replace('body{', '@import "x.css"; body{'),
      '외부 파일·리소스': SAMPLE_HTML.replace('<h1>', '<img src="https://example.com/a.png"><h1>'),
      'import/export/require': SAMPLE_HTML.replace("document.getElementById('b')", "import('x'); document.getElementById('b')"),
    };
    for (const [label, html] of Object.entries(cases)) assert.ok(violations(html).includes(label), label);
    assert.deepEqual(violations(SAMPLE_HTML.replace('<h1>', '<img src="data:image/png;base64,AA"><h1>')), []);
  });

  test('모델 응답에서 HTML만 꺼내고 제목을 읽는다', () => {
    const html = extractHtml(`다음과 같습니다.\n\`\`\`html\n${SAMPLE_HTML}\n\`\`\`\n설명 끝`);
    assert.equal(html, SAMPLE_HTML);
    assert.equal(htmlTitle(html), '토론 근거 점검기');
    assert.equal(extractHtml('HTML 없음'), null);
    assert.throws(() => checkModelHtml('HTML 없음'), ValidationError);
    assert.throws(() => checkModelHtml(SAMPLE_HTML, { prompt: '로그인 화면도 넣어 줘' }), (e) => e.issues.includes('연습용 기능 안내 필요'));
    assert.equal(checkModelHtml(SAMPLE_HTML.replace('</body>', `<p>${PRACTICE_NOTICE}</p></body>`), { prompt: '로그인' }).includes(PRACTICE_NOTICE), true);
    assert.throws(() => checkModelHtml(SAMPLE_HTML, { finishReason: 'length' }), /형식/);
  });

  test('개인정보·부적절 요청을 막고 연락처를 가린다', () => {
    assert.match(blockedReason('010-1234-5678로 연락하는 앱'), /전화번호/);
    assert.match(blockedReason('시험 정답 유출 앱'), /만들 수 없어요/);
    assert.equal(blockedReason(PRACTICE_TEMPLATES[0].prompt), null);
    const out = redact('연락 010-1234-5678, a.b@school.kr, 900101-1234567');
    assert.doesNotMatch(out, /1234-5678|school\.kr|1234567/);
  });

  test('템플릿은 분류별로 있고, 발표 원고가 쓰는 공통 예시는 그대로다', () => {
    assert.deepEqual(TEMPLATE_GROUPS.map((g) => g.title), ['순서·뽑기', '시간', '확인·참여', '안내']);
    for (const g of TEMPLATE_GROUPS) assert.ok(PRACTICE_TEMPLATES.filter((t) => t.group === g.id).length >= 2, g.title);
    assert.equal(PRACTICE_TEMPLATES[0].chip, '우리 반 발표 순서');
    assert.equal(PRACTICE_TEMPLATES[0].followUp, ROULETTE_REQUEST);
    assert.equal(ROULETTE_REQUEST, '지금 발표할 모둠과 다음 모둠을 크게 보여 줘.');
    for (const key of ['title', 'intro', 'entries', 'drawLabel', 'nextLabel']) assert.ok(key in ROULETTE_EXAMPLE, key);
    assert.deepEqual(ROULETTE_EXAMPLE.entries, ['1모둠', '2모둠', '3모둠', '4모둠']);
    for (const t of PRACTICE_TEMPLATES) {
      assert.ok(t.prompt.length > 40 && t.followUp, t.id);
      assert.equal(blockedReason(t.prompt), null, t.id);
    }
  });

  test('연습용 앱은 모든 템플릿과 후속 부탁에서 검사를 통과한다', () => {
    const kinds = new Set();
    for (const t of PRACTICE_TEMPLATES) {
      const first = mockApp({ prompt: t.prompt });
      const second = mockApp({ prompt: t.followUp, previousHtml: first });
      kinds.add(detectKind(t.prompt));
      assert.deepEqual(violations(first), [], t.id);
      assert.deepEqual(violations(second), [], `${t.id} 수정`);
    }
    assert.equal(kinds.size, PRACTICE_TEMPLATES.length);
    const order = mockApp({ prompt: PRACTICE_TEMPLATES[0].prompt });
    assert.equal(htmlTitle(order), '우리 반 발표 순서');
    assert.doesNotMatch(order, /지금 발표/);
    assert.match(mockApp({ prompt: ROULETTE_REQUEST, previousHtml: order }), /지금 발표/);
  });

  test('대기열은 동시 실행 수를 지키고 대기 순서를 알려 준다', async () => {
    const limiter = createLimiter(1, 2);
    let release;
    const gate = new Promise((r) => { release = r; });
    const a = limiter.run(() => gate, { id: 'a' });
    const b = limiter.run(async () => 'b', { id: 'b' });
    const c = limiter.run(async () => 'c', { id: 'c' });
    assert.equal(limiter.position('a'), 0);
    assert.equal(limiter.position('b'), 1);
    assert.equal(limiter.position('c'), 2);
    await assert.rejects(limiter.run(async () => 'd'), (e) => e.status === 503);
    release('a');
    assert.deepEqual(await Promise.all([a, b, c]), ['a', 'b', 'c']);
  });

  test('예약어에는 public 최상위 이름이 들어간다', () => {
    const fx = makeFixture();
    try {
      const names = reservedSlugs(fx.publicDir);
      for (const n of ['api', 'host', 'assets', 'media', 'deck', 'index']) assert.ok(names.has(n), n);
    } finally {
      rmSync(fx.dir, { recursive: true, force: true });
    }
  });

  test('슬라이드 전체 보기와 영상 모드 주소는 강의 주소로 쓸 수 없다', () => {
    const names = reservedSlugs(fileURLToPath(new URL('../public', import.meta.url)));
    for (const n of ['slides', 'video']) assert.ok(names.has(n), n);
  });

  test('예전 DB(JSON 앱 정의)를 HTML 버전으로 옮긴다', () => {
    const fx = makeFixture();
    try {
      mkdirSync(fx.dataDir, { recursive: true });
      const old = new DatabaseSync(join(fx.dataDir, 'vibe.sqlite'));
      old.exec(`
        CREATE TABLE rooms (code TEXT PRIMARY KEY, slide INTEGER NOT NULL DEFAULT 1, step INTEGER NOT NULL DEFAULT 0, deadline INTEGER, open INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
        CREATE TABLE participants (id TEXT PRIMARY KEY, room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE, nickname TEXT NOT NULL, help INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
        CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('host', 'participant')), room_code TEXT NOT NULL, participant_id TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
        CREATE TABLE versions (id TEXT PRIMARY KEY, participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE, request_id TEXT NOT NULL, previous_id TEXT, mode TEXT NOT NULL CHECK (mode IN ('upstage', 'practice')), app TEXT NOT NULL, prompt TEXT, created_at INTEGER NOT NULL, UNIQUE (participant_id, request_id));
        INSERT INTO rooms (code, created_at, updated_at) VALUES ('123456', 1, 1);
        INSERT INTO participants (id, room_code, nickname, created_at) VALUES ('p1', '123456', '옛 선생님', 1);
      `);
      const insert = old.prepare('INSERT INTO versions VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      insert.run('v1', 'p1', 'req-old-0001', null, 'upstage', JSON.stringify({ ...ROULETTE_EXAMPLE, showNext: true }), '발표 순서', 2);
      insert.run('v2', 'p1', 'req-old-0002', 'v1', 'practice', JSON.stringify({ title: '선택', question: '골라요', options: [{ label: 'A', feedback: 'a' }, { label: 'B', feedback: 'b' }], retryLabel: '다시' }), null, 3);
      insert.run('v3', 'p1', 'req-old-0003', null, 'practice', '{깨진', null, 4);
      old.close();

      const store = openStore(fx.dataDir);
      const versions = store.versions('p1');
      assert.deepEqual(versions.map((v) => v.id), ['v1', 'v2', 'v3']);
      assert.equal(versions[0].title, ROULETTE_EXAMPLE.title);
      assert.match(versions[0].html, /지금 발표/);
      assert.equal(versions[1].previousId, 'v1');
      for (const v of versions) assert.deepEqual(violations(v.html), [], v.id);
      assert.equal(store.room('123456').slug, null);
      store.close();
      const again = openStore(fx.dataDir);
      assert.equal(again.versions('p1').length, 3);
      again.close();
      assert.deepEqual(violations(legacyAppHtml(null)), []);
    } finally {
      rmSync(fx.dir, { recursive: true, force: true });
    }
  });
});

// ── HTTP ───────────────────────────────────────────────
describe('강의 서버 HTTP', () => {
  let ctx;
  let fake;
  let gate = null; // 테스트가 응답 시점을 붙잡을 때 쓰는 Promise
  let replies = []; // 차례로 돌려줄 응답. 비어 있으면 SAMPLE_HTML

  before(async () => {
    fake = fakeUpstage(async (call) => {
      if (gate) await gate;
      if (replies.length) {
        const r = replies.shift();
        return typeof r === 'function' ? r(call) : r;
      }
      return SAMPLE_HTML;
    });
    ctx = await start({}, fake.fetchImpl);
  });
  after(() => stop(ctx));

  test('정적 파일: /, /host, /deck.js, 숨김·상위 경로 차단', async () => {
    const c = client(ctx.base);
    for (const path of ['/', '/host']) {
      const r = await c.get(path);
      assert.equal(r.status, 200);
      assert.match(r.headers.get('content-type'), /text\/html/);
      assert.match(r.text, /연수/);
    }
    const js = await c.get('/deck.js');
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /javascript/);
    assert.equal((await c.get('/.secret')).status, 404);
    assert.equal((await c.get('/%2e%2e/outside.txt')).status, 404);
    assert.equal((await c.get('/..%2foutside.txt')).status, 404);
    assert.equal((await c.get('/nope.js')).status, 404);
  });

  test('MP4 Range 요청', async () => {
    const c = client(ctx.base);
    const full = await c.get('/media/clip.mp4');
    assert.equal(full.status, 200);
    assert.equal(full.headers.get('content-type'), 'video/mp4');
    const part = await c.get('/media/clip.mp4', { range: 'bytes=2-5' });
    assert.equal(part.status, 206);
    assert.equal(part.text, '2345');
    assert.equal(part.headers.get('content-range'), 'bytes 2-5/16');
    assert.equal((await c.get('/media/clip.mp4', { range: 'bytes=-3' })).text, 'def');
    const bad = await c.get('/media/clip.mp4', { range: 'bytes=99-' });
    assert.equal(bad.status, 416);
  });

  test('미인증 401과 없는 API 404', async () => {
    const c = client(ctx.base);
    const r = await c.get('/api/state');
    assert.equal(r.status, 401);
    assert.equal(typeof r.json.error, 'string');
    assert.equal((await c.get('/api/nothing')).status, 404);
    assert.equal((await c.get('/api/host')).status, 405);
  });

  test('강사 로그인: 틀린 비밀번호 401, 맞으면 방 생성·재접속 시 같은 방', async () => {
    const c = client(ctx.base);
    assert.equal((await c.post('/api/host', { password: 'wrong' })).status, 401);
    const r = await c.post('/api/host', { password: PASSWORD });
    assert.equal(r.status, 200);
    assert.equal(r.json.role, 'host');
    assert.match(r.json.room.code, /^\d{6}$/);
    assert.deepEqual(
      { slide: r.json.room.slide, step: r.json.room.step, deadline: r.json.room.deadline, open: r.json.room.open, showcase: r.json.room.showcase, slug: r.json.room.slug, lectureUrl: r.json.room.lectureUrl },
      { slide: 1, step: 0, deadline: null, open: true, showcase: null, slug: null, lectureUrl: null },
    );
    assert.match(r.setCookie, /HttpOnly/);
    assert.doesNotMatch(r.setCookie, /Secure/);
    const again = await client(ctx.base).post('/api/host', { password: PASSWORD });
    assert.equal(again.json.room.code, r.json.room.code);
  });

  test('HTTPS 프록시 뒤에서는 Secure 쿠키', async () => {
    const r = await client(ctx.base).post('/api/host', { password: PASSWORD }, { 'x-forwarded-proto': 'https' });
    assert.match(r.setCookie, /Secure/);
  });

  test('참가자 입장과 코드 검사', async () => {
    const { json: { room } } = await client(ctx.base).post('/api/host', { password: PASSWORD });
    const p = client(ctx.base);
    assert.equal((await p.post('/api/join', { code: '12', nickname: 'a' })).status, 400);
    const wrong = room.code === '000000' ? '000001' : '000000';
    assert.equal((await p.post('/api/join', { code: wrong, nickname: 'a' })).status, 404);
    assert.equal((await p.post('/api/join', { code: room.code, nickname: '' })).status, 400);
    assert.equal((await p.post('/api/join', { code: room.code, nickname: 'x'.repeat(21) })).status, 400);
    const ok = await p.post('/api/join', { code: ` ${room.code} `, nickname: '  이 선생  ' });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.me.nickname, '이 선생');
    assert.deepEqual((await p.get('/api/state')).json.me, ok.json.me);
  });

  test('강사 제어가 참가자 상태에 반영되고 권한·범위를 검사한다', async () => {
    const { host, p } = await hostAndParticipant(ctx.base);
    assert.equal((await p.post('/api/control', { slide: 2 })).status, 403);
    const deadline = Date.now() + 5 * 60 * 1000;
    const r = await host.post('/api/control', { slide: 15, step: 2, deadline });
    assert.equal(r.status, 200);
    const seen = await p.get('/api/state');
    assert.equal(seen.json.room.slide, 15);
    assert.equal(seen.json.room.step, 2);
    assert.equal(seen.json.room.deadline, deadline);
    for (const bad of [{ slide: 0 }, { slide: 23 }, { slide: 1.5 }, { step: 3 }, { step: -1 }, { deadline: 'soon' }, { open: 'yes' }, { showcaseId: 'abc' }]) {
      assert.equal((await host.post('/api/control', bad)).status, 400, JSON.stringify(bad));
    }
    assert.equal((await host.post('/api/control', { slide: 21 })).status, 200);
    const cleared = await host.post('/api/control', { deadline: null, showcaseId: null });
    assert.equal(cleared.json.room.deadline, null);
    await host.post('/api/control', { slide: 1, step: 0 });
  });

  test('다시 보기와 즉시 완료가 현재 단계에만 전달된다', async () => {
    const { host, p } = await hostAndParticipant(ctx.base);
    const scene = { slide: 13, step: 0 };
    await host.post('/api/control', scene);
    const play = { ...scene, motion: 'replay' };
    assert.equal((await p.post('/api/control', play)).status, 403);
    assert.equal((await host.post('/api/control', { ...play, motion: 'invalid' })).status, 400);
    const replay = await host.post('/api/control', play);
    assert.equal(replay.json.room.motionCue.action, 'replay');
    assert.deepEqual((await p.get('/api/state')).json.room.motionCue, replay.json.room.motionCue);
    await host.post('/api/control', { step: 1 });
    assert.equal((await host.post('/api/control', play)).status, 409);
    assert.equal((await p.get('/api/state')).json.room.motionCue, null);
    await host.post('/api/control', { slide: 1, step: 0 });
  });

  test('Solar Pro 4 생성: 단일 HTML 요청 형식, 식별정보 제외, HTML 버전 저장', async () => {
    const { p, me } = await hostAndParticipant(ctx.base, '박별명');
    const before = fake.calls.length;
    const r = await p.post('/api/generate', { prompt: '토론에서 근거 문장을 고르게 하는 도구', requestId: rid(1) });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.version.mode, 'upstage');
    assert.equal(r.json.version.html, SAMPLE_HTML);
    assert.equal(r.json.version.title, '토론 근거 점검기');
    assert.equal(r.json.version.prompt, '토론에서 근거 문장을 고르게 하는 도구');
    assert.equal(fake.calls.length, before + 1);

    const call = fake.calls.at(-1);
    assert.equal(call.url, 'https://upstage.example/v1/chat/completions');
    assert.equal(call.headers.authorization, 'Bearer test-key-not-real');
    assert.equal(call.body.model, 'solar-pro4');
    assert.equal(call.body.response_format, undefined);
    assert.ok(call.body.max_tokens >= 4000);
    assert.equal(call.body.messages[0].role, 'system');
    assert.match(call.body.messages[0].content, /단일 HTML/);
    const sent = JSON.stringify(call.body);
    assert.doesNotMatch(sent, /박별명/);
    assert.ok(!sent.includes(me.id));

    const list = await p.get('/api/versions');
    assert.deepEqual(list.json.versions.map((v) => v.id), [r.json.version.id]);
  });

  test('수정 요청은 이전 HTML을 함께 보내고 새 버전을 만든다', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    const first = await p.post('/api/generate', { prompt: '첫 버전', requestId: rid(2) });
    replies = [appHtml('고친 점검기')];
    const fix = await p.post('/api/generate', { prompt: '버튼 이름을 바꿔 줘', previousId: first.json.version.id, requestId: rid(3) });
    assert.equal(fix.status, 200, fix.text);
    assert.equal(fix.json.version.title, '고친 점검기');
    assert.equal(fix.json.version.previousId, first.json.version.id);
    const messages = fake.calls.at(-1).body.messages;
    assert.deepEqual(messages.map((m) => m.role), ['system', 'user', 'assistant', 'user']);
    assert.equal(messages[1].content, '첫 버전');
    assert.equal(messages[2].content, SAMPLE_HTML);
    assert.equal(messages[3].content, '버튼 이름을 바꿔 줘');
    const list = await p.get('/api/versions');
    assert.deepEqual(list.json.versions.map((v) => v.prompt), ['첫 버전', '버튼 이름을 바꿔 줘']);
  });

  test('다른 참가자의 버전은 읽거나 이어서 고칠 수 없다', async () => {
    const a = await hostAndParticipant(ctx.base, 'A');
    const b = await hostAndParticipant(ctx.base, 'B');
    const va = await a.p.post('/api/generate', { prompt: 'A의 도구', requestId: rid(4) });
    assert.equal((await b.p.post('/api/generate', { prompt: '남의 것 고치기', previousId: va.json.version.id, requestId: rid(5) })).status, 404);
    assert.ok(!(await b.p.get('/api/versions')).json.versions.some((v) => v.id === va.json.version.id));
    assert.equal((await a.host.get('/api/versions')).status, 403);
  });

  test('같은 requestId는 한 번만 호출하고, 진행 중 다른 요청은 429', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    let release;
    gate = new Promise((r) => { release = r; });
    const before = fake.calls.length;
    const id = rid(6);
    const first = p.post('/api/generate', { prompt: '중복 테스트', requestId: id });
    await new Promise((r) => setTimeout(r, 30));
    const dup = p.post('/api/generate', { prompt: '중복 테스트', requestId: id });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal((await p.post('/api/generate', { prompt: '다른 요청', requestId: rid(7) })).status, 429);
    gate = null;
    release();
    const [r1, r2] = await Promise.all([first, dup]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r1.json.version.id, r2.json.version.id);
    assert.equal(fake.calls.length, before + 1);
    const again = await p.post('/api/generate', { prompt: '중복 테스트', requestId: id });
    assert.equal(again.json.version.id, r1.json.version.id);
    assert.equal(fake.calls.length, before + 1);
  });

  test('형식이 어긋난 응답은 위반 내용과 함께 한 번 다시 만들고, 계속 틀리면 502·저장 안 함', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    const before = fake.calls.length;
    replies = ['화면을 만들 수 없습니다'];
    const recovered = await p.post('/api/generate', { prompt: '재시도', requestId: rid(8) });
    assert.equal(recovered.status, 200, recovered.text);
    assert.equal(fake.calls.length, before + 2);
    const retry = fake.calls.at(-1).body.messages;
    assert.equal(retry.at(-2).role, 'assistant');
    assert.match(retry.at(-1).content, /완결된 단일 HTML 필요/);

    const external = SAMPLE_HTML.replace('<script>', '<script src="https://cdn.example/x.js"></script><script>');
    replies = [external, external];
    const failId = rid(9);
    const failed = await p.post('/api/generate', { prompt: '계속 실패', requestId: failId });
    assert.equal(failed.status, 502);
    assert.match(failed.json.error, /한 파일 앱/);
    assert.equal((await p.get('/api/versions')).json.versions.length, 1);
    // 실패한 요청은 같은 requestId로 다시 보내면 새로 만든다.
    const retried = await p.post('/api/generate', { prompt: '계속 실패', requestId: failId });
    assert.equal(retried.status, 200);
  });

  test('부적절하거나 개인정보가 든 부탁은 모델에 보내지 않는다', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    const before = fake.calls.length;
    const r = await p.post('/api/generate', { prompt: '학생 연락처 010-1234-5678을 보여 주는 앱', requestId: rid(31) });
    assert.equal(r.status, 400);
    assert.match(r.json.error, /전화번호/);
    assert.equal(fake.calls.length, before);
  });

  test('Upstage 오류 상태를 안내 문구로 바꾸고 키를 드러내지 않는다', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    replies = [new Response('{"error":"bad key test-key-not-real"}', { status: 401 })];
    const r = await p.post('/api/generate', { prompt: '키 오류', requestId: rid(10) });
    assert.equal(r.status, 502);
    assert.doesNotMatch(r.text, /test-key-not-real/);
    const before = fake.calls.length;
    replies = [1, 2, 3].map(() => new Response('{}', { status: 429 }));
    assert.equal((await p.post('/api/generate', { prompt: '한도', requestId: rid(11) })).status, 503);
    assert.equal(fake.calls.length, before + 3); // 429는 두 번 더 기다렸다가 묻는다.
    replies = [new Response('{}', { status: 500 })];
    assert.equal((await p.post('/api/generate', { prompt: '잠깐 오류', requestId: rid(12) })).status, 200);
  });

  test('HTML 직접 고쳐 저장: 검사·requestId 중복 방지·권한', async () => {
    const { p, host } = await hostAndParticipant(ctx.base);
    const bad = await p.post('/api/versions', { html: SAMPLE_HTML.replace("document.getElementById('b')", "fetch('/x'); document.getElementById('b')"), requestId: rid(13) });
    assert.equal(bad.status, 400);
    assert.match(bad.json.error, /네트워크 API/);
    assert.equal((await p.post('/api/versions', { html: SAMPLE_HTML, requestId: 'short' })).status, 400);
    assert.equal((await p.post('/api/versions', { html: '', requestId: rid(14) })).status, 400);
    const id = rid(15);
    const ok = await p.post('/api/versions', { html: appHtml('직접 고친 앱'), requestId: id });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.version.mode, 'manual');
    assert.equal(ok.json.version.title, '직접 고친 앱');
    assert.equal(ok.json.version.prompt, null);
    assert.equal((await p.post('/api/versions', { html: SAMPLE_HTML, requestId: id })).json.version.id, ok.json.version.id);
    const next = await p.post('/api/versions', { html: appHtml('한 번 더'), requestId: rid(16), previousId: ok.json.version.id });
    assert.equal(next.json.version.previousId, ok.json.version.id);
    assert.equal((await p.post('/api/versions', { html: SAMPLE_HTML, requestId: rid(17), previousId: 'nope' })).status, 404);
    assert.equal((await host.post('/api/versions', { html: SAMPLE_HTML, requestId: rid(18) })).status, 403);
    const big = await p.post('/api/versions', { html: SAMPLE_HTML.replace('</body>', `<p>${'가'.repeat(80_000)}</p></body>`), requestId: rid(19) });
    assert.equal(big.status, 413);
  });

  test('도움 요청과 강사 대시보드', async () => {
    const { p, host, me } = await hostAndParticipant(ctx.base, '도움이');
    await p.post('/api/versions', { html: SAMPLE_HTML, requestId: rid(20) });
    assert.equal((await p.post('/api/help', { active: 'yes' })).status, 400);
    assert.deepEqual((await p.post('/api/help', { active: true })).json, { ok: true });
    assert.equal((await p.get('/api/dashboard')).status, 403);
    const d = await host.get('/api/dashboard');
    assert.equal(d.status, 200);
    const row = d.json.participants.find((x) => x.id === me.id);
    assert.deepEqual(row, { id: me.id, nickname: '도움이', versions: 1, help: true, deployments: [] });
    assert.deepEqual(d.json.submissions, []);
  });

  test('강사는 같은 수업 참가자의 HTML 버전을 열 수 있고, 부탁 문장은 받지 않는다', async () => {
    const { host, p, me, code } = await hostAndParticipant(ctx.base, '앱 만든 선생님');
    const url = '/api/dashboard/versions?participant=' + me.id;
    assert.deepEqual((await host.get(url)).json.versions, []);
    await p.post('/api/generate', { prompt: '선생님의 비공개 요청', requestId: rid(21) });
    await p.post('/api/versions', { html: appHtml('두 번째 버전'), requestId: rid(22) });
    const review = await host.get(url);
    assert.equal(review.status, 200);
    assert.equal(review.json.nickname, '앱 만든 선생님');
    assert.deepEqual(review.json.versions.map((v) => v.title), ['토론 근거 점검기', '두 번째 버전']);
    assert.deepEqual(Object.keys(review.json.versions[0]).sort(), ['createdAt', 'html', 'id', 'mode', 'title']);
    assert.doesNotMatch(review.text, /비공개 요청/);
    assert.equal((await client(ctx.base).get(url)).status, 401);
    assert.equal((await p.get(url)).status, 403);
    const otherCode = code === '100001' ? '100002' : '100001';
    ctx.app.store.db.prepare('INSERT INTO rooms (code, created_at, updated_at) VALUES (?, 0, 0)').run(otherCode);
    const other = ctx.app.store.addParticipant(otherCode, '다른 수업');
    assert.equal((await host.get('/api/dashboard/versions?participant=' + other.id)).status, 404);
  });

  test('실습 마감 시 입장·생성·저장을 막는다', async () => {
    const { host, p, code } = await hostAndParticipant(ctx.base);
    await host.post('/api/control', { open: false });
    assert.equal((await client(ctx.base).post('/api/join', { code, nickname: '늦은' })).status, 403);
    assert.equal((await p.post('/api/generate', { prompt: 'x', requestId: rid(23) })).status, 403);
    assert.equal((await p.post('/api/versions', { html: SAMPLE_HTML, requestId: rid(24) })).status, 403);
    assert.equal((await p.get('/api/versions')).status, 200);
    await host.post('/api/control', { open: true });
  });

  test('요청 형식·크기·출처 검사', async () => {
    const { p } = await hostAndParticipant(ctx.base);
    assert.equal((await p.raw('POST', '/api/help', '{"active":true}', { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await p.raw('POST', '/api/help', '{bad json')).status, 400);
    assert.equal((await p.post('/api/generate', { prompt: 'x'.repeat(40_000), requestId: rid(25) })).status, 413);
    assert.equal((await p.post('/api/generate', { prompt: 'x'.repeat(2001), requestId: rid(26) })).status, 400);
    assert.equal((await p.post('/api/versions', { html: 'x'.repeat(300_000), requestId: rid(27) })).status, 413);
    assert.equal((await p.post('/api/help', { active: false }, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await p.post('/api/help', { active: false }, { origin: ctx.base })).status, 200);
  });
});

describe('오래 걸리는 생성은 202로 알리고 다시 묻는다', () => {
  test('대기 중에는 202와 상태를, 끝나면 버전을 돌려준다', async () => {
    let release;
    const gate = new Promise((r) => { release = r; });
    const fake = fakeUpstage(async () => { await gate; return SAMPLE_HTML; });
    const ctx = await start({ env: { GENERATE_WAIT_MS: '40' } }, fake.fetchImpl);
    try {
      const { p } = await hostAndParticipant(ctx.base);
      const id = rid(50);
      const first = await p.post('/api/generate', { prompt: '느린 생성', requestId: id });
      assert.equal(first.status, 202, first.text);
      assert.equal(first.json.pending, true);
      assert.equal(first.json.status, 'running');
      assert.equal(first.json.position, 0);
      const poll = await p.get('/api/generate?requestId=' + id);
      assert.equal(poll.status, 202);
      assert.equal((await client(ctx.base).get('/api/generate?requestId=' + id)).status, 401);
      release();
      await new Promise((r) => setTimeout(r, 20));
      const done = await p.get('/api/generate?requestId=' + id);
      assert.equal(done.status, 200);
      assert.equal(done.json.version.title, '토론 근거 점검기');
      assert.equal((await p.get('/api/generate?requestId=' + rid(51))).status, 404);
      assert.equal(fake.calls.length, 1);
    } finally {
      release();
      await stop(ctx);
    }
  });

  test('실패한 작업은 다시 물으면 오류를 알려 준다', async () => {
    let release;
    const gate = new Promise((r) => { release = r; });
    const fake = fakeUpstage(async () => { await gate; return new Response('{}', { status: 401 }); });
    const ctx = await start({ env: { GENERATE_WAIT_MS: '30' } }, fake.fetchImpl);
    try {
      const { p } = await hostAndParticipant(ctx.base);
      const id = rid(52);
      assert.equal((await p.post('/api/generate', { prompt: '실패할 생성', requestId: id })).status, 202);
      release();
      await new Promise((r) => setTimeout(r, 20));
      const failed = await p.get('/api/generate?requestId=' + id);
      assert.equal(failed.status, 502);
      assert.equal((await p.get('/api/generate?requestId=' + id)).status, 404);
    } finally {
      release();
      await stop(ctx);
    }
  });
});

describe('수업 지우기', () => {
  let ctx;
  before(async () => { ctx = await start({ env: { PRACTICE_MODE: '1' } }); });
  after(() => stop(ctx));

  test('배포가 없는 수업만 지우고, 참가자·버전도 함께 지운다', async () => {
    const { host, p, code } = await hostAndParticipant(ctx.base, '점검');
    const v = await p.post('/api/generate', { prompt: PRACTICE_TEMPLATES[0].prompt, requestId: rid(90) });
    assert.equal(v.status, 200, v.text);
    assert.equal((await p.post('/api/rooms/delete', { room: code })).status, 403);
    assert.equal((await host.post('/api/room', { slug: 'zz-check' })).status, 200);
    assert.equal((await p.post('/api/deploy', { slug: 'check', versionId: v.json.version.id })).status, 200);
    const blocked = await host.post('/api/rooms/delete', { room: code });
    assert.equal(blocked.status, 409);
    assert.equal((await host.post('/api/dashboard/deployments/delete', { room: code, slug: 'check' })).status, 200);
    const ok = await host.post('/api/rooms/delete', { room: code });
    assert.equal(ok.status, 200, ok.text);
    const db = ctx.app.store.db;
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE code = ?').get(code).n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM participants WHERE room_code = ?').get(code).n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM versions WHERE id = ?').get(v.json.version.id).n, 0);
    assert.equal((await client(ctx.base).get('/zz-check/')).status, 404);
    // 강사가 들어가 있던 수업이라 강사 세션도 함께 지워진다. 다시 로그인하면 남은 가장 최근 수업이 열린다.
    assert.equal((await host.post('/api/rooms/delete', { room: code })).status, 401);
    const again = await host.post('/api/host', { password: PASSWORD });
    assert.equal(again.status, 200);
    assert.notEqual(again.json.room.code, code);
  });
});

describe('강의 주소와 배포', () => {
  let ctx;
  before(async () => { ctx = await start({ env: { PRACTICE_MODE: '1' } }); });
  after(() => stop(ctx));

  test('강의 주소 형식·예약어·권한을 검사하고 상태에 싣는다', async () => {
    const { host, p } = await hostAndParticipant(ctx.base);
    for (const bad of ['A', 'a', '-abc', 'Hallym 1127', 'x'.repeat(31), 'hallym_1127', '한림']) {
      assert.equal((await host.post('/api/room', { slug: bad })).status, 400, bad);
    }
    for (const word of ['api', 'host', 'assets', 'media', 'deck', 'index']) {
      const r = await host.post('/api/room', { slug: word });
      assert.equal(r.status, 400, word);
      assert.match(r.json.error, /쓸 수 없어요/);
    }
    assert.equal((await p.post('/api/room', { slug: 'hallym-1127' })).status, 403);
    const ok = await host.post('/api/room', { slug: ' Hallym-1127 ' });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.room.slug, 'hallym-1127');
    assert.equal(ok.json.room.lectureUrl, `${ctx.base}/hallym-1127/`);
    assert.equal((await p.get('/api/state')).json.room.slug, 'hallym-1127');
  });

  test('배포: 주소 확인 → 공개 → 재배포는 주소 그대로 내용만 바뀐다', async () => {
    const { p, code } = await hostAndParticipant(ctx.base, '배포 선생님');
    const v1 = await p.post('/api/generate', { prompt: PRACTICE_TEMPLATES[0].prompt, requestId: rid(60) });
    assert.equal(v1.json.version.mode, 'practice');
    const check = await p.get('/api/deploy/check?slug=order');
    assert.deepEqual([check.json.available, check.json.url], [true, `${ctx.base}/hallym-1127/order/`]);
    assert.equal((await p.get('/api/deploy/check?slug=Or_der')).json.available, false);

    const d1 = await p.post('/api/deploy', { slug: 'order', versionId: v1.json.version.id });
    assert.equal(d1.status, 200, d1.text);
    assert.equal(d1.json.redeployed, false);
    assert.deepEqual(
      { slug: d1.json.deployment.slug, url: d1.json.deployment.url, versionNo: d1.json.deployment.versionNo, hidden: d1.json.deployment.hidden },
      { slug: 'order', url: `${ctx.base}/hallym-1127/order/`, versionNo: 1, hidden: false },
    );

    const anon = client(ctx.base);
    const lecture = await anon.get('/hallym-1127');
    assert.equal(lecture.status, 301);
    assert.equal(lecture.headers.get('location'), '/hallym-1127/');
    const list = await anon.get('/hallym-1127/');
    assert.equal(list.status, 200);
    assert.match(list.headers.get('content-type'), /text\/html/);
    assert.match(list.text, /우리 반 발표 순서/);
    assert.match(list.text, /배포 선생님/);
    assert.match(list.text, /href="\/hallym-1127\/order\/"/);
    assert.match(list.headers.get('content-security-policy'), /default-src 'none'/);
    const noSlash = await anon.get('/hallym-1127/order');
    assert.equal(noSlash.status, 301);
    assert.equal(noSlash.headers.get('location'), '/hallym-1127/order/');
    const app = await anon.get('/hallym-1127/order/');
    assert.equal(app.status, 200);
    assert.equal(app.text, v1.json.version.html);
    assert.equal(app.headers.get('content-security-policy'), APP_CSP);
    assert.match(APP_CSP, /^sandbox allow-scripts allow-forms allow-modals;/);
    assert.match(APP_CSP, /default-src 'none'/);
    assert.equal(app.headers.get('cache-control'), 'no-store');
    assert.equal(app.headers.get('x-content-type-options'), 'nosniff');
    const head = await anon.raw('HEAD', '/hallym-1127/order/');
    assert.equal(head.status, 200);
    assert.equal(head.text, '');
    const upper = await anon.get('/Hallym-1127/Order/');
    assert.equal(upper.status, 301);
    assert.equal(upper.headers.get('location'), '/hallym-1127/order/');

    const v2 = await p.post('/api/generate', { prompt: ROULETTE_REQUEST, previousId: v1.json.version.id, requestId: rid(61) });
    assert.match(v2.json.version.html, /지금 발표/);
    const mineCheck = await p.get('/api/deploy/check?slug=order');
    assert.equal(mineCheck.json.mine, true);
    const d2 = await p.post('/api/deploy', { slug: 'order', versionId: v2.json.version.id });
    assert.equal(d2.json.redeployed, true);
    assert.equal(d2.json.deployments.length, 1);
    assert.equal(d2.json.deployment.versionNo, 2);
    assert.equal(d2.json.deployment.url, d1.json.deployment.url);
    assert.match((await anon.get('/hallym-1127/order/')).text, /지금 발표/);

    const mine = await p.get('/api/deployments');
    assert.equal(mine.json.limit, 3);
    assert.equal(mine.json.lectureUrl, `${ctx.base}/hallym-1127/`);
    assert.deepEqual(mine.json.deployments.map((d) => [d.slug, d.versionId]), [['order', v2.json.version.id]]);

    const host = client(ctx.base);
    await host.post('/api/host', { password: PASSWORD });
    const dash = await host.get('/api/dashboard');
    const row = dash.json.participants.find((x) => x.nickname === '배포 선생님');
    assert.deepEqual(row.deployments, [{ slug: 'order', url: `${ctx.base}/hallym-1127/order/`, versionNo: 2, hidden: false }]);
    assert.equal(dash.json.room.code, code);
  });

  test('같은 강의 안에서 앱 주소는 유일하고, 한 사람당 3개까지', async () => {
    const a = await hostAndParticipant(ctx.base, '가');
    const b = await hostAndParticipant(ctx.base, '나');
    const va = await a.p.post('/api/generate', { prompt: '활동 타이머 만들어 줘', requestId: rid(62) });
    const vb = await b.p.post('/api/generate', { prompt: '모둠 점수판 만들어 줘', requestId: rid(63) });
    assert.equal((await a.p.post('/api/deploy', { slug: 'timer', versionId: va.json.version.id })).status, 200);
    const taken = await b.p.post('/api/deploy', { slug: 'timer', versionId: vb.json.version.id });
    assert.equal(taken.status, 409);
    assert.match(taken.json.error, /다른 선생님/);
    const check = await b.p.get('/api/deploy/check?slug=timer');
    assert.equal(check.json.available, false);
    assert.equal((await b.p.post('/api/deploy', { slug: 'score', versionId: va.json.version.id })).status, 404);
    assert.equal((await b.p.post('/api/deploy', { slug: 'x', versionId: vb.json.version.id })).status, 400);

    for (const slug of ['b-one', 'b-two', 'b-three']) {
      assert.equal((await b.p.post('/api/deploy', { slug, versionId: vb.json.version.id })).status, 200, slug);
    }
    const fourth = await b.p.post('/api/deploy', { slug: 'b-four', versionId: vb.json.version.id });
    assert.equal(fourth.status, 409);
    assert.match(fourth.json.error, /3개/);
    assert.equal((await b.p.get('/api/deploy/check?slug=b-four')).json.available, false);
    assert.equal((await b.p.post('/api/deploy', { slug: 'b-two', versionId: vb.json.version.id })).status, 200);
    assert.equal((await a.p.post('/api/deploy/remove', { slug: 'b-one' })).status, 404);
    const removed = await b.p.post('/api/deploy/remove', { slug: 'b-one' });
    assert.deepEqual(removed.json.deployments.map((d) => d.slug), ['b-two', 'b-three']);
    assert.equal((await client(ctx.base).get('/hallym-1127/b-one/')).status, 404);
    assert.equal((await b.p.post('/api/deploy', { slug: 'b-four', versionId: vb.json.version.id })).status, 200);
  });

  test('강사는 숨기기·다시 보이기·삭제를 하고, 참가자는 할 수 없다', async () => {
    const { host, p } = await hostAndParticipant(ctx.base, '숨김 선생님');
    const v = await p.post('/api/generate', { prompt: '시험 D-day 만들어 줘', requestId: rid(64) });
    await p.post('/api/deploy', { slug: 'dday', versionId: v.json.version.id });
    const anon = client(ctx.base);
    assert.equal((await anon.get('/hallym-1127/dday/')).status, 200);

    assert.equal((await p.post('/api/dashboard/deployments', { slug: 'dday', hidden: true })).status, 403);
    assert.equal((await p.get('/api/dashboard/deployments')).status, 403);
    const hidden = await host.post('/api/dashboard/deployments', { slug: 'dday', hidden: true });
    assert.equal(hidden.status, 200, hidden.text);
    assert.equal(hidden.json.deployments.find((d) => d.slug === 'dday').hidden, true);
    const gone = await anon.get('/hallym-1127/dday/');
    assert.equal(gone.status, 404);
    assert.match(gone.headers.get('content-type'), /text\/html/);
    assert.match(gone.text, /주소를 찾을 수 없어요/);
    assert.doesNotMatch((await anon.get('/hallym-1127/')).text, /dday/);
    assert.equal((await p.get('/api/deployments')).json.deployments.find((d) => d.slug === 'dday').hidden, true);
    // 참가자가 다시 배포해도 강사가 숨긴 상태는 그대로다.
    await p.post('/api/deploy', { slug: 'dday', versionId: v.json.version.id });
    assert.equal((await anon.get('/hallym-1127/dday/')).status, 404);

    await host.post('/api/dashboard/deployments', { slug: 'dday', hidden: false });
    assert.equal((await anon.get('/hallym-1127/dday/')).status, 200);
    const list = await host.get('/api/dashboard/deployments');
    const row = list.json.deployments.find((d) => d.slug === 'dday');
    assert.deepEqual(
      { nickname: row.nickname, versionNo: row.versionNo, url: row.url, title: row.title },
      { nickname: '숨김 선생님', versionNo: 1, url: `${ctx.base}/hallym-1127/dday/`, title: '시험 D-day' },
    );
    assert.equal(list.json.room.slug, 'hallym-1127');
    assert.equal((await host.post('/api/dashboard/deployments', { slug: 'dday', hidden: 'yes' })).status, 400);
    assert.equal((await host.post('/api/dashboard/deployments/delete', { slug: 'nope' })).status, 404);
    const deleted = await host.post('/api/dashboard/deployments/delete', { slug: 'dday' });
    assert.ok(!deleted.json.deployments.some((d) => d.slug === 'dday'));
    assert.equal((await anon.get('/hallym-1127/dday/')).status, 404);
    assert.equal((await p.get('/api/versions')).json.versions.length, 1);
  });

  test('배포된 앱이 있으면 강의 주소를 바꾸지 못하고, 없는 주소는 친절한 404', async () => {
    const { host } = await hostAndParticipant(ctx.base);
    const r = await host.post('/api/room', { slug: 'hallym-1128' });
    assert.equal(r.status, 409);
    assert.match(r.json.error, /바꿀 수 없어요/);
    assert.equal((await host.post('/api/room', { slug: 'hallym-1127' })).status, 200);
    const anon = client(ctx.base);
    const none = await anon.get('/no-such-lecture/');
    assert.equal(none.status, 404);
    assert.match(none.text, /강의 주소를 다시 확인/);
    assert.equal((await anon.get('/hallym-1127/missing/')).status, 404);
    assert.equal((await anon.get('/hallym-1127/order/extra')).status, 404);
    // 정적 파일과 /api, /host는 공개 주소 처리에 가리지 않는다.
    assert.equal((await anon.get('/deck.js')).status, 200);
    assert.equal((await anon.get('/host')).status, 200);
    assert.equal((await anon.get('/api/state')).status, 401);
  });

  test('새 수업을 만들면 강사 화면이 옮겨 가고, 지난 강의의 배포도 관리할 수 있다', async () => {
    const host = client(ctx.base);
    const old = await host.post('/api/host', { password: PASSWORD });
    const dupe = await host.post('/api/rooms', { slug: 'hallym-1127' });
    assert.equal(dupe.status, 409);
    const p = client(ctx.base);
    assert.equal((await p.post('/api/join', { code: old.json.room.code, nickname: '참가' })).status, 200);
    assert.equal((await p.post('/api/rooms', {})).status, 403);
    const made = await host.post('/api/rooms', { slug: 'school-b' });
    assert.equal(made.status, 200, made.text);
    assert.notEqual(made.json.room.code, old.json.room.code);
    assert.equal(made.json.room.slug, 'school-b');
    assert.equal((await host.get('/api/state')).json.room.code, made.json.room.code);
    assert.equal((await client(ctx.base).post('/api/host', { password: PASSWORD })).json.room.code, made.json.room.code);

    const rooms = await host.get('/api/rooms');
    assert.deepEqual(rooms.json.rooms.slice(0, 2).map((r) => [r.slug, r.current]), [['school-b', true], ['hallym-1127', false]]);
    assert.ok(rooms.json.rooms[1].deployments > 0);
    const past = await host.get('/api/dashboard/deployments?room=' + old.json.room.code);
    assert.equal(past.json.room.slug, 'hallym-1127');
    assert.equal(past.json.room.current, false);
    assert.ok(past.json.deployments.some((d) => d.slug === 'order'));
    const slug = past.json.deployments[0].slug;
    await host.post('/api/dashboard/deployments', { room: old.json.room.code, slug, hidden: true });
    assert.equal((await client(ctx.base).get(`/hallym-1127/${slug}/`)).status, 404);
    await host.post('/api/dashboard/deployments', { room: old.json.room.code, slug, hidden: false });
    assert.equal((await host.get('/api/dashboard/deployments?room=999999x')).status, 404);
    const empty = await host.post('/api/rooms', {});
    assert.equal(empty.json.room.slug, null);
  });
});

describe('공개 주소의 기준', () => {
  test('PUBLIC_URL이 있으면 그 주소로, 없으면 X-Forwarded-Proto를 따라 만든다', async () => {
    let ctx = await start({ env: { PRACTICE_MODE: '1', PUBLIC_URL: 'https://vibecoding.alluser.kr' } });
    try {
      const { host } = await hostAndParticipant(ctx.base);
      const r = await host.post('/api/room', { slug: 'hallym-1127' });
      assert.equal(r.json.room.lectureUrl, 'https://vibecoding.alluser.kr/hallym-1127/');
      const fromSite = await host.post('/api/room', { slug: 'hallym-1127' }, { origin: 'https://vibecoding.alluser.kr' });
      assert.equal(fromSite.status, 200);
    } finally {
      await stop(ctx);
    }
    ctx = await start({ env: { PRACTICE_MODE: '1', TRUST_PROXY: '1' } });
    try {
      const host = client(ctx.base);
      await host.post('/api/host', { password: PASSWORD });
      const r = await host.post('/api/room', { slug: 'proxy-test' }, { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'vibecoding.alluser.kr' });
      assert.equal(r.json.room.lectureUrl, 'https://vibecoding.alluser.kr/proxy-test/');
    } finally {
      await stop(ctx);
    }
  });
});

describe('연습 모드와 재시작', () => {
  test('PRACTICE_MODE=1이면 Upstage를 부르지 않고 연습용 HTML 앱을 만든다', async () => {
    const fake = fakeUpstage(() => { throw new Error('호출되면 안 됨'); });
    const ctx = await start({ env: { PRACTICE_MODE: '1' } }, fake.fetchImpl);
    try {
      const { p } = await hostAndParticipant(ctx.base);
      const r = await p.post('/api/generate', { prompt: PRACTICE_TEMPLATES[0].prompt, requestId: rid(70) });
      assert.equal(r.status, 200, r.text);
      assert.equal(r.json.version.mode, 'practice');
      assert.equal(r.json.version.title, '우리 반 발표 순서');
      assert.deepEqual(violations(r.json.version.html), []);
      const fix = await p.post('/api/generate', { prompt: ROULETTE_REQUEST, previousId: r.json.version.id, requestId: rid(71) });
      assert.equal(fix.json.version.mode, 'practice');
      assert.match(fix.json.version.html, /지금 발표/);
      assert.match(fix.json.version.html, /다음 발표/);
      for (const t of PRACTICE_TEMPLATES.slice(1)) {
        const made = await p.post('/api/generate', { prompt: t.prompt, requestId: rid(72) });
        assert.equal(made.status, 200, t.id);
      }
      assert.equal(fake.calls.length, 0);
    } finally {
      await stop(ctx);
    }
  });

  test('HOST_PASSWORD가 없으면 강사 로그인 503', async () => {
    const ctx = await start({ env: { HOST_PASSWORD: '' } });
    try {
      assert.equal((await client(ctx.base).post('/api/host', { password: '' })).status, 503);
    } finally {
      await stop(ctx);
    }
  });

  test('서버를 다시 켜도 세션·방·버전·배포가 남는다', async () => {
    const fixture = makeFixture();
    let ctx = await start({ fixture, env: { PRACTICE_MODE: '1' } });
    const { host, p, code } = await hostAndParticipant(ctx.base);
    await host.post('/api/room', { slug: 'restart-test' });
    const v = await p.post('/api/generate', { prompt: '저장 확인', requestId: rid(73) });
    await p.post('/api/deploy', { slug: 'keep', versionId: v.json.version.id });
    const cookie = p.cookie;
    await ctx.app.close();

    ctx = await start({ fixture, env: { PRACTICE_MODE: '1' } });
    try {
      const res = await fetch(`${ctx.base}/api/versions`, { headers: { cookie } });
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.versions[0].id, v.json.version.id);
      const state = await (await fetch(`${ctx.base}/api/state`, { headers: { cookie } })).json();
      assert.equal(state.room.code, code);
      assert.equal(state.room.slug, 'restart-test');
      assert.equal((await fetch(`${ctx.base}/restart-test/keep/`)).status, 200);
    } finally {
      await stop(ctx);
    }
  });
});

describe('모델 응답 보정', () => {
  test('사소한 누락은 고치고, 잘린 응답은 거른다', async () => {
    const { extractHtml, stripEmoji, violations } = await import('../server/html-rules.mjs');
    const body = '<style>a{}</style><script>1</script>';
    for (const raw of [
      `<!doctype html><html><body>${body}</body>`,
      `<html><body>${body}</body></html>`,
      `설명입니다.\n\`\`\`html\n<!doctype html><html><body>${body}</body></html>\n\`\`\`\n끝`,
    ]) {
      const html = extractHtml(raw);
      assert.match(html, /^<!doctype html>/i);
      assert.match(html, /<\/html>$/i);
      assert.deepEqual(violations(html), []);
    }
    assert.equal(extractHtml('<!doctype html><html><body><script>let a = 1;'), null);
    assert.equal(stripEmoji('<b>🎉 축하 👍🏻 ✅</b>').includes('🎉'), false);
    assert.deepEqual(violations(stripEmoji(`<!doctype html><html><body>${body}<p>👍🏻 좋아요</p></body></html>`)), []);
  });
});

describe('검사식 오탐', () => {
  test('대문자 상수와의 비교는 JSX로 보지 않고, 진짜 JSX는 잡는다', async () => {
    const { violations } = await import('../server/html-rules.mjs');
    const page = (js) => `<!doctype html><html><body><style>a{}</style><script>${js}</script></body></html>`;
    assert.deepEqual(violations(page('const NAMES=[1,2]; for (let i = 0; i < NAMES.length; i++) {} if (1<COLS.length) {}')), []);
    assert.ok(violations(page('ReactDOM.render(<App />, root)')).includes('프레임워크·JSX·TypeScript'));
    assert.ok(violations(page('const el = <Button onClick={go}>시작</Button>;')).includes('프레임워크·JSX·TypeScript'));
  });
});

describe('브라우저 저장소 보정', () => {
  test('localStorage를 메모리 저장소로 바꿔 검사를 통과하고 그대로 동작한다', async () => {
    const { neutralizeStorage, violations } = await import('../server/html-rules.mjs');
    const html = neutralizeStorage('<!doctype html><html><body><style>a{}</style><script>window.localStorage.setItem("n","3"); sessionStorage.getItem("x"); document.title = localStorage.getItem("n");</script></body></html>');
    assert.deepEqual(violations(html), []);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(';');
    const doc = { title: '' };
    new Function('document', scripts)(doc);
    assert.equal(doc.title, '3');
  });
});
