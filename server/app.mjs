import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DEPLOY_LIMIT, openStore } from './db.mjs';
import { HTML_MAX_BYTES, extractHtml, htmlBytes, violations } from './html-rules.mjs';
import { HttpError, parseCookies, readJson, sendJson, serveStatic } from './http.mjs';
import { blockedReason } from './safety.mjs';
import { createGenerator } from './upstage.mjs';

const COOKIE = 'vibe_sid';
const COOKIE_MAX_AGE = 24 * 60 * 60;
const BODY_LIMIT = 32 * 1024;
const HTML_BODY_LIMIT = HTML_MAX_BYTES + 64 * 1024;
const SLIDES = [1, 22];
const STEPS = [0, 2];
const REQUEST_ID = /^[A-Za-z0-9_-]{8,100}$/;
const PROMPT_MAX = 2000;
const NICKNAME_MAX = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const FAILED_JOB_TTL_MS = 10 * 60 * 1000;

export const SLUG = /^[a-z0-9][a-z0-9-]{1,29}$/;
const SLUG_HINT = '주소는 영어 소문자·숫자·하이픈(-)으로 2–30자, 첫 글자는 소문자나 숫자로 적어 주세요.';
// 강의 주소로 쓸 수 없는 이름. public/ 최상위 파일·폴더 이름은 서버를 켤 때 더한다.
const RESERVED_BASE = ['api', 'host', 'app', 'apps', 'assets', 'static', 'public', 'admin', 'index', 'health', 'favicon', 'robots', 'login', 'logout', 'dashboard', 'www', 'join', 'qr'];

// 배포한 앱: 고유 출처 없는 sandbox에서 인라인 코드만 실행하고 네트워크·폼 전송을 막는다(수도여고 APP_CSP).
export const APP_CSP = "sandbox allow-scripts allow-forms allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; form-action 'none'; base-uri 'none'";
const PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function samePassword(given, expected) {
  const a = createHash('sha256').update(String(given)).digest();
  const b = createHash('sha256').update(String(expected)).digest();
  return timingSafeEqual(a, b);
}

/** 짧은 시간 안의 실패 횟수를 키별로 센다(비밀번호·코드 대입 방지). */
function failureLimiter(max, windowMs) {
  const hits = new Map();
  return {
    check(key) {
      const h = hits.get(key);
      if (h && h.resetAt > Date.now() && h.count >= max) {
        throw new HttpError(429, '시도가 너무 많습니다. 잠시 뒤 다시 해 주세요.');
      }
    },
    fail(key) {
      const t = Date.now();
      const h = hits.get(key);
      if (!h || h.resetAt <= t) hits.set(key, { count: 1, resetAt: t + windowMs });
      else h.count++;
      if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= t) hits.delete(k);
    },
  };
}

export function reservedSlugs(publicDir) {
  const names = new Set(RESERVED_BASE);
  try {
    for (const name of readdirSync(publicDir)) {
      const lower = name.toLowerCase();
      names.add(lower);
      const dot = lower.indexOf('.');
      if (dot > 0) names.add(lower.slice(0, dot));
    }
  } catch {
    /* public 폴더가 없으면 기본 예약어만 쓴다. */
  }
  return names;
}

function page(title, body) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:#f7f1e5;color:#172f2e;font:18px/1.6 "Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;padding:clamp(16px,4vw,48px)}
main{max-width:880px;margin:0 auto}
.brand{font-size:14px;color:#476c60;letter-spacing:.04em}
h1{font-size:clamp(28px,5vw,44px);line-height:1.2;margin:6px 0 10px;color:#15584d}
p{margin:0 0 14px}
ul{list-style:none;padding:0;margin:24px 0;display:grid;gap:12px}
li a{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;padding:16px 20px;background:#fffdf4;border:2px solid #172f2e;border-radius:14px;color:inherit;text-decoration:none;box-shadow:4px 4px 0 #d7e4dc}
li a:hover,li a:focus-visible{background:#e6f1e8;outline:none}
li strong{font-size:22px}
li span{color:#3d5a50}
li code{margin-left:auto;font-size:15px;color:#15584d}
.empty{padding:20px;border:2px dashed #c9bcaa;border-radius:14px;background:#fffdf4}
.back{color:#15584d}
</style>
</head>
<body><main>${body}</main></body>
</html>`;
}

export function createApp({ config, fetchImpl = globalThis.fetch }) {
  const store = openStore(config.dataDir);
  store.purgeSessions();
  const generator = createGenerator(config, fetchImpl);
  const reserved = reservedSlugs(config.publicDir);
  const hostLogins = failureLimiter(10, 5 * 60 * 1000);
  const joins = failureLimiter(60, 5 * 60 * 1000);
  const jobs = new Map(); // `${participantId}:${requestId}` → 생성 작업
  const busy = new Map(); // participantId → 진행 중인 작업 키
  const motionCues = new Map(); // Only the current scene has a playback command.

  const purgeTimer = setInterval(() => {
    store.purgeSessions();
    const t = Date.now();
    for (const [key, job] of jobs) if (job.failedAt && t - job.failedAt > FAILED_JOB_TTL_MS) jobs.delete(key);
  }, 10 * 60 * 1000);
  purgeTimer.unref();

  // ── 공통 ────────────────────────────────────────────
  function clientKey(req) {
    if (config.trustProxy) {
      const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (fwd) return fwd;
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function isHttps(req) {
    if (config.cookieSecure || req.socket.encrypted) return true;
    return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  }

  /** 공개 주소의 기준. PUBLIC_URL이 없으면 요청의 Host와 X-Forwarded-Proto로 만든다. */
  function originOf(req) {
    if (config.publicUrl) return config.publicUrl;
    const forwarded = config.trustProxy ? String(req.headers['x-forwarded-host'] || '').split(',')[0].trim() : '';
    const host = forwarded || String(req.headers.host || '').trim();
    if (!/^(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:]+\])(?::\d{1,5})?$/.test(host)) return '';
    return `${isHttps(req) ? 'https' : 'http'}://${host}`;
  }

  const lectureUrl = (req, slug) => (slug ? `${originOf(req)}/${slug}/` : null);
  const appUrl = (req, roomSlug, slug) => `${originOf(req)}/${roomSlug}/${slug}/`;

  function setSessionCookie(req, res, token) {
    const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${COOKIE_MAX_AGE}`];
    if (isHttps(req)) parts.push('Secure');
    res.setHeader('set-cookie', parts.join('; '));
  }

  function startSession(req, res, data) {
    const old = parseCookies(req.headers.cookie)[COOKIE];
    if (old) store.deleteSession(hashToken(old));
    const token = randomBytes(32).toString('base64url');
    store.createSession(hashToken(token), data);
    setSessionCookie(req, res, token);
  }

  function getSession(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token || token.length > 200) return null;
    const s = store.session(hashToken(token));
    if (!s) return null;
    const room = store.room(s.roomCode);
    if (!room) return null;
    let me = null;
    if (s.role === 'participant') {
      me = store.participant(s.participantId);
      if (!me || me.roomCode !== room.code) return null;
    }
    return { role: s.role, room, me };
  }

  function requireSession(req, role) {
    const s = getSession(req);
    if (!s) throw new HttpError(401, '먼저 수업 코드로 입장해 주세요.');
    if (role && s.role !== role) {
      throw new HttpError(403, role === 'host' ? '강사만 할 수 있습니다.' : '참가자 화면에서만 할 수 있습니다.');
    }
    return s;
  }

  function stateOf({ role, room, me }, req) {
    return {
      role,
      room: {
        code: room.code, slide: room.slide, step: room.step, deadline: room.deadline, open: room.open,
        showcase: null, motionCue: motionCues.get(room.code) ?? null,
        slug: room.slug, lectureUrl: lectureUrl(req, room.slug),
      },
      me: me ? { id: me.id, nickname: me.nickname } : null,
    };
  }

  function checkOrigin(req) {
    if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, '허용되지 않은 출처의 요청입니다.');
    const origin = req.headers.origin;
    if (!origin) return;
    let host;
    try {
      host = new URL(origin).host;
    } catch {
      throw new HttpError(403, '허용되지 않은 출처의 요청입니다.');
    }
    const allowed = [req.headers.host, req.headers['x-forwarded-host']].filter(Boolean).flatMap((h) => String(h).split(',').map((s) => s.trim()));
    if (config.publicUrl) allowed.push(new URL(config.publicUrl).host);
    if (!allowed.includes(host)) throw new HttpError(403, '허용되지 않은 출처의 요청입니다.');
  }

  function requireRequestId(value) {
    if (typeof value !== 'string' || !REQUEST_ID.test(value)) {
      throw new HttpError(400, 'requestId는 영문·숫자·-·_ 8–100자여야 합니다.');
    }
    return value;
  }

  function requireOpen(room) {
    if (!room.open) throw new HttpError(403, '강사가 실습을 마감했습니다.');
  }

  /** 형식이 맞으면 소문자 주소를, 아니면 400. */
  function requireSlug(value, label = '주소') {
    if (typeof value !== 'string') throw new HttpError(400, `${label}를 적어 주세요.`);
    const slug = value.trim().toLowerCase();
    if (!SLUG.test(slug)) throw new HttpError(400, SLUG_HINT);
    return slug;
  }

  function requireLectureSlug(value) {
    const slug = requireSlug(value, '강의 주소');
    if (reserved.has(slug)) throw new HttpError(400, `‘${slug}’는 사이트에서 쓰는 이름이라 강의 주소로 쓸 수 없어요.`);
    return slug;
  }

  function hostRoomOf(s, code) {
    if (code === undefined || code === null || code === '') return s.room;
    const room = typeof code === 'string' ? store.room(code) : null;
    if (!room) throw new HttpError(404, '수업을 찾을 수 없습니다.');
    return room;
  }

  function participantDeployment(req, room, d) {
    return {
      slug: d.slug, url: appUrl(req, room.slug, d.slug), versionId: d.versionId, versionNo: d.versionNo,
      title: d.title, hidden: d.hidden, updatedAt: d.updatedAt,
    };
  }

  function myDeployments(req, s) {
    return {
      roomSlug: s.room.slug,
      lectureUrl: lectureUrl(req, s.room.slug),
      limit: DEPLOY_LIMIT,
      deployments: store.deploymentsOf(s.me.id).map((d) => participantDeployment(req, s.room, d)),
    };
  }

  function hostDeployment(req, room, d) {
    return {
      slug: d.slug, url: appUrl(req, room.slug, d.slug), title: d.title, nickname: d.nickname,
      participantId: d.participantId, versionNo: d.versionNo, hidden: d.hidden, updatedAt: d.updatedAt,
    };
  }

  // ── 생성 작업 ────────────────────────────────────────
  function jobStatus(key) {
    const job = jobs.get(key);
    if (!job) return null;
    return { pending: true, requestId: job.requestId, status: job.status, position: generator.position(key), queue: generator.stats() };
  }

  async function waitForJob(key, res) {
    const job = jobs.get(key);
    let timer;
    const timeout = new Promise((r) => { timer = setTimeout(() => r(null), config.generateWaitMs); });
    try {
      const version = await Promise.race([job.promise, timeout]);
      if (version) return { version };
    } catch (err) {
      if (jobs.get(key) === job) jobs.delete(key);
      throw err;
    } finally {
      clearTimeout(timer);
    }
    sendJson(res, 202, jobStatus(key));
    return undefined;
  }

  function startJob({ key, participantId, requestId, prompt, previous }) {
    const job = { requestId, status: 'queued', failedAt: null, promise: null };
    job.promise = (async () => {
      const html = await generator.generate({
        id: key,
        prompt,
        previousHtml: previous?.html ?? null,
        previousPrompt: previous?.prompt ?? null,
        onStart: () => { job.status = 'running'; },
      });
      return store.insertVersion({
        participantId, requestId, previousId: previous?.id ?? null,
        mode: config.practice ? 'practice' : 'upstage', html, prompt,
      });
    })();
    job.promise.then(
      () => { if (jobs.get(key) === job) jobs.delete(key); },
      (err) => {
        job.status = 'failed';
        job.failedAt = Date.now();
        if (!(err instanceof HttpError)) console.error('[server] 생성 실패:', err?.stack || err);
      },
    ).finally(() => {
      if (busy.get(participantId) === key) busy.delete(participantId);
    });
    jobs.set(key, job);
    busy.set(participantId, key);
    return job;
  }

  // ── 라우트 ──────────────────────────────────────────
  const routes = {
    'GET /api/state': (req) => stateOf(requireSession(req), req),

    'POST /api/host': async (req, res, body) => {
      const key = `host:${clientKey(req)}`;
      hostLogins.check(key);
      if (!config.hostPassword) throw new HttpError(503, '서버에 HOST_PASSWORD가 설정되지 않았습니다.');
      if (typeof body.password !== 'string' || !samePassword(body.password, config.hostPassword)) {
        hostLogins.fail(key);
        throw new HttpError(401, '강사 비밀번호가 맞지 않습니다.');
      }
      const room = store.hostRoom();
      startSession(req, res, { role: 'host', roomCode: room.code });
      return stateOf({ role: 'host', room, me: null }, req);
    },

    'POST /api/join': async (req, res, body) => {
      const key = `join:${clientKey(req)}`;
      joins.check(key);
      const code = typeof body.code === 'string' ? body.code.replace(/\s+/g, '') : '';
      const nickname = typeof body.nickname === 'string' ? body.nickname.replace(/\s+/g, ' ').trim() : '';
      if (!/^\d{6}$/.test(code)) {
        joins.fail(key);
        throw new HttpError(400, '수업 코드 6자리 숫자를 입력해 주세요.');
      }
      if (!nickname || nickname.length > NICKNAME_MAX) {
        throw new HttpError(400, `별명은 1–${NICKNAME_MAX}자로 입력해 주세요.`);
      }
      const room = store.room(code);
      if (!room) {
        joins.fail(key);
        throw new HttpError(404, '수업 코드를 찾을 수 없습니다. 화면의 코드를 다시 확인해 주세요.');
      }
      requireOpen(room);
      const me = store.addParticipant(room.code, nickname);
      startSession(req, res, { role: 'participant', roomCode: room.code, participantId: me.id });
      return stateOf({ role: 'participant', room, me }, req);
    },

    'POST /api/control': async (req, res, body) => {
      const s = requireSession(req, 'host');
      if ('motion' in body) {
        if (!['finish', 'replay'].includes(body.motion)) throw new HttpError(400, '장면 재생 요청을 확인해 주세요.');
        if (s.room.slide !== body.slide || s.room.step !== body.step) {
          throw new HttpError(409, '강사 화면이 다른 단계로 이동했습니다. 현재 장면을 확인해 주세요.');
        }
        motionCues.set(s.room.code, { id: randomBytes(12).toString('hex'), action: body.motion });
        return stateOf(s, req);
      }
      const patch = {};
      if ('slide' in body) {
        if (!Number.isInteger(body.slide) || body.slide < SLIDES[0] || body.slide > SLIDES[1]) {
          throw new HttpError(400, `slide는 ${SLIDES[0]}–${SLIDES[1]} 사이의 정수여야 합니다.`);
        }
        patch.slide = body.slide;
      }
      if ('step' in body) {
        if (!Number.isInteger(body.step) || body.step < STEPS[0] || body.step > STEPS[1]) {
          throw new HttpError(400, `step은 ${STEPS[0]}–${STEPS[1]} 사이의 정수여야 합니다.`);
        }
        patch.step = body.step;
      }
      if ('deadline' in body) {
        const d = body.deadline;
        if (d !== null && !(Number.isInteger(d) && Math.abs(d - Date.now()) <= DAY_MS)) {
          throw new HttpError(400, 'deadline은 null 또는 현재 시각 기준 하루 이내의 epoch ms여야 합니다.');
        }
        patch.deadline = d;
      }
      if ('open' in body) {
        if (typeof body.open !== 'boolean') throw new HttpError(400, 'open은 true 또는 false여야 합니다.');
        patch.open = body.open;
      }
      if ('showcaseId' in body && body.showcaseId !== null) {
        throw new HttpError(400, '이번 버전에서는 작품 띄우기를 지원하지 않습니다. showcaseId는 null만 보낼 수 있습니다.');
      }
      const room = store.updateRoom(s.room.code, patch);
      if (room.slide !== s.room.slide || room.step !== s.room.step) motionCues.delete(room.code);
      return stateOf({ role: 'host', room, me: null }, req);
    },

    // ── 강의(수업 방)와 강의 주소 ──
    'GET /api/rooms': (req) => {
      const s = requireSession(req, 'host');
      return {
        rooms: store.rooms().map((r) => ({
          code: r.code, slug: r.slug, url: lectureUrl(req, r.slug), createdAt: r.createdAt,
          participants: r.participants, deployments: r.deployments, current: r.code === s.room.code,
        })),
      };
    },

    'POST /api/rooms': async (req, res, body) => {
      requireSession(req, 'host');
      let slug = null;
      if (body.slug !== undefined && body.slug !== null && String(body.slug).trim() !== '') {
        slug = requireLectureSlug(body.slug);
        if (store.roomBySlug(slug)) throw new HttpError(409, '다른 수업이 이미 쓰고 있는 강의 주소예요.');
      }
      let room;
      try {
        room = store.createRoom(slug);
      } catch (err) {
        if (/UNIQUE/i.test(String(err?.message))) throw new HttpError(409, '다른 수업이 이미 쓰고 있는 강의 주소예요.');
        throw err;
      }
      startSession(req, res, { role: 'host', roomCode: room.code });
      return stateOf({ role: 'host', room, me: null }, req);
    },

    // 연습·점검용으로 만든 수업을 지운다. 공개된 앱이 사라지지 않도록 배포가 남은 수업은 지우지 않는다.
    'POST /api/rooms/delete': async (req, res, body) => {
      const s = requireSession(req, 'host');
      if (typeof body.room !== 'string' || !body.room) throw new HttpError(400, '지울 수업 코드를 적어 주세요.');
      const room = hostRoomOf(s, body.room);
      if (store.countDeploymentsInRoom(room.code) > 0) {
        throw new HttpError(409, '배포된 앱이 있는 수업은 지울 수 없어요. 배포 목록을 먼저 정리해 주세요.');
      }
      store.deleteRoom(room.code);
      return { deleted: room.code };
    },

    'POST /api/room': async (req, res, body) => {
      const s = requireSession(req, 'host');
      const room = hostRoomOf(s, body.room);
      const slug = body.slug === null || (typeof body.slug === 'string' && !body.slug.trim()) ? null : requireLectureSlug(body.slug);
      if (slug !== room.slug) {
        if (store.countDeploymentsInRoom(room.code) > 0) {
          throw new HttpError(409, '이미 배포된 앱이 있어 강의 주소를 바꿀 수 없어요. 배포 목록을 먼저 정리해 주세요.');
        }
        const owner = slug ? store.roomBySlug(slug) : null;
        if (owner && owner.code !== room.code) throw new HttpError(409, '다른 수업이 이미 쓰고 있는 강의 주소예요.');
        try {
          store.setRoomSlug(room.code, slug);
        } catch (err) {
          if (/UNIQUE/i.test(String(err?.message))) throw new HttpError(409, '다른 수업이 이미 쓰고 있는 강의 주소예요.');
          throw err;
        }
      }
      const updated = store.room(room.code);
      if (updated.code === s.room.code) return stateOf({ role: 'host', room: updated, me: null }, req);
      return { room: { code: updated.code, slug: updated.slug, lectureUrl: lectureUrl(req, updated.slug) } };
    },

    // ── 버전과 생성 ──
    'GET /api/versions': (req) => {
      const s = requireSession(req, 'participant');
      return { versions: store.versions(s.me.id) };
    },

    /** 참가자가 코드를 직접 고쳐 새 버전으로 저장한다. 배포될 수 있으니 생성 결과와 같은 검사를 한다. */
    'POST /api/versions': async (req, res, body) => {
      const s = requireSession(req, 'participant');
      requireOpen(s.room);
      const requestId = requireRequestId(body.requestId);
      const existing = store.versionByRequest(s.me.id, requestId);
      if (existing) return { version: existing };
      if (typeof body.html !== 'string' || !body.html.trim()) throw new HttpError(400, '저장할 HTML 코드를 넣어 주세요.');
      if (htmlBytes(body.html) > HTML_MAX_BYTES) throw new HttpError(413, 'HTML이 너무 깁니다. 200KB 이하로 줄여 주세요.');
      const html = extractHtml(body.html);
      const issues = html ? violations(html) : ['<!doctype html>로 시작해 </html>로 끝나는 HTML 필요'];
      if (issues.length) throw new HttpError(400, `저장하지 못했어요. 고칠 점: ${issues.join(', ')}`);
      let previousId = null;
      if (body.previousId !== undefined && body.previousId !== null) {
        if (typeof body.previousId !== 'string' || !store.version(body.previousId, s.me.id)) {
          throw new HttpError(404, '고친 이전 버전을 찾을 수 없습니다.');
        }
        previousId = body.previousId;
      }
      const version = store.insertVersion({ participantId: s.me.id, requestId, previousId, mode: 'manual', html });
      return { version };
    },

    'POST /api/generate': async (req, res, body) => {
      const s = requireSession(req, 'participant');
      requireOpen(s.room);
      const requestId = requireRequestId(body.requestId);
      const participantId = s.me.id;

      const existing = store.versionByRequest(participantId, requestId);
      if (existing) return { version: existing };
      const key = `${participantId}:${requestId}`;
      const running = jobs.get(key);
      if (running && running.status !== 'failed') return waitForJob(key, res);
      if (running) jobs.delete(key); // 실패한 요청을 같은 requestId로 다시 보내면 새로 만든다.

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt) throw new HttpError(400, '만들거나 고칠 내용을 적어 주세요.');
      if (prompt.length > PROMPT_MAX) throw new HttpError(400, `요청은 ${PROMPT_MAX}자 이하로 줄여 주세요.`);
      const blocked = blockedReason(prompt);
      if (blocked) throw new HttpError(400, blocked);
      let previous = null;
      if (body.previousId !== undefined && body.previousId !== null) {
        if (typeof body.previousId !== 'string') throw new HttpError(400, 'previousId 형식이 올바르지 않습니다.');
        previous = store.version(body.previousId, participantId);
        if (!previous) throw new HttpError(404, '고칠 이전 버전을 찾을 수 없습니다.');
      }
      if (busy.has(participantId)) {
        throw new HttpError(429, '이전 만들기 요청이 아직 진행 중입니다. 끝난 뒤 다시 눌러 주세요.');
      }
      startJob({ key, participantId, requestId, prompt, previous });
      return waitForJob(key, res);
    },

    /** 202를 받은 브라우저가 결과를 다시 묻는다. */
    'GET /api/generate': async (req, res, body, url) => {
      const s = requireSession(req, 'participant');
      const requestId = requireRequestId(url.searchParams.get('requestId'));
      const key = `${s.me.id}:${requestId}`;
      if (jobs.has(key)) return waitForJob(key, res);
      const version = store.versionByRequest(s.me.id, requestId);
      if (version) return { version };
      throw new HttpError(404, '만들던 요청을 찾지 못했어요. ‘다시 보내기’를 눌러 주세요.');
    },

    'POST /api/help': async (req, res, body) => {
      const s = requireSession(req, 'participant');
      if (typeof body.active !== 'boolean') throw new HttpError(400, 'active는 true 또는 false여야 합니다.');
      store.setHelp(s.me.id, body.active);
      return { ok: true };
    },

    // ── 배포 ──
    'GET /api/deployments': (req) => myDeployments(req, requireSession(req, 'participant')),

    'GET /api/deploy/check': (req, res, body, url) => {
      const s = requireSession(req, 'participant');
      const raw = url.searchParams.get('slug') ?? '';
      const slug = raw.trim().toLowerCase();
      if (!s.room.slug) return { slug, available: false, message: '강사가 아직 강의 주소를 정하지 않았어요.' };
      if (!SLUG.test(slug)) return { slug, available: false, message: SLUG_HINT };
      const url2 = appUrl(req, s.room.slug, slug);
      const found = store.deployment(s.room.code, slug);
      if (found && found.participantId === s.me.id) {
        return { slug, available: true, mine: true, url: url2, message: '내가 배포한 주소예요. 다시 배포하면 내용만 바뀌어요.' };
      }
      if (found) return { slug, available: false, url: url2, message: '이 강의에서 다른 선생님이 쓰고 있는 앱 주소예요.' };
      if (store.countDeploymentsOf(s.me.id) >= DEPLOY_LIMIT) {
        return { slug, available: false, url: url2, message: `앱 주소는 한 사람당 ${DEPLOY_LIMIT}개까지 만들 수 있어요. 있는 주소에 다시 배포해 주세요.` };
      }
      return { slug, available: true, mine: false, url: url2, message: '쓸 수 있는 주소예요.' };
    },

    'POST /api/deploy': async (req, res, body) => {
      const s = requireSession(req, 'participant');
      if (!s.room.slug) throw new HttpError(409, '강사가 아직 강의 주소를 정하지 않았어요. 강사에게 알려 주세요.');
      const slug = requireSlug(body.slug, '앱 주소');
      if (typeof body.versionId !== 'string') throw new HttpError(400, '배포할 버전을 골라 주세요.');
      const version = store.version(body.versionId, s.me.id);
      if (!version) throw new HttpError(404, '배포할 버전을 찾을 수 없습니다.');
      const found = store.deployment(s.room.code, slug);
      let redeployed = false;
      if (found) {
        if (found.participantId !== s.me.id) throw new HttpError(409, '이 강의에서 다른 선생님이 쓰고 있는 앱 주소예요.');
        store.redeploy(found.id, version.id);
        redeployed = true;
      } else {
        if (store.countDeploymentsOf(s.me.id) >= DEPLOY_LIMIT) {
          throw new HttpError(409, `앱 주소는 한 사람당 ${DEPLOY_LIMIT}개까지 만들 수 있어요. 있는 주소에 다시 배포해 주세요.`);
        }
        try {
          store.insertDeployment({ roomCode: s.room.code, slug, participantId: s.me.id, versionId: version.id });
        } catch (err) {
          if (/UNIQUE/i.test(String(err?.message))) throw new HttpError(409, '방금 다른 선생님이 같은 앱 주소를 썼어요. 다른 주소를 적어 주세요.');
          throw err;
        }
      }
      const list = myDeployments(req, s);
      return { redeployed, deployment: list.deployments.find((d) => d.slug === slug), ...list };
    },

    'POST /api/deploy/remove': async (req, res, body) => {
      const s = requireSession(req, 'participant');
      const slug = requireSlug(body.slug, '앱 주소');
      const found = store.deployment(s.room.code, slug);
      if (!found || found.participantId !== s.me.id) throw new HttpError(404, '내가 배포한 앱 주소가 아닙니다.');
      store.deleteDeployment(found.id);
      return myDeployments(req, s);
    },

    // ── 강사 대시보드 ──
    'GET /api/dashboard/versions': (req, res, body, url) => {
      const s = requireSession(req, 'host');
      const participant = store.participant(url.searchParams.get('participant') ?? '');
      if (!participant || participant.roomCode !== s.room.code) {
        throw new HttpError(404, '이 수업에서 참가자를 찾을 수 없습니다.');
      }
      const versions = store.versions(participant.id).map(({ id, title, html, mode, createdAt }) => ({ id, title, html, mode, createdAt }));
      return { nickname: participant.nickname, versions };
    },

    'GET /api/dashboard': (req) => {
      const s = requireSession(req, 'host');
      const byParticipant = new Map();
      for (const d of store.deploymentsInRoom(s.room.code)) {
        if (!byParticipant.has(d.participantId)) byParticipant.set(d.participantId, []);
        byParticipant.get(d.participantId).push({ slug: d.slug, url: s.room.slug ? appUrl(req, s.room.slug, d.slug) : null, versionNo: d.versionNo, hidden: d.hidden });
      }
      return {
        room: { code: s.room.code, slug: s.room.slug, lectureUrl: lectureUrl(req, s.room.slug) },
        participants: store.dashboard(s.room.code).map((p) => ({ ...p, deployments: byParticipant.get(p.id) ?? [] })),
        submissions: [],
      };
    },

    'GET /api/dashboard/deployments': (req, res, body, url) => {
      const s = requireSession(req, 'host');
      const room = hostRoomOf(s, url.searchParams.get('room'));
      return {
        room: { code: room.code, slug: room.slug, lectureUrl: lectureUrl(req, room.slug), current: room.code === s.room.code },
        deployments: store.deploymentsInRoom(room.code).map((d) => hostDeployment(req, room, d)),
      };
    },

    'POST /api/dashboard/deployments': async (req, res, body) => {
      const s = requireSession(req, 'host');
      const room = hostRoomOf(s, body.room);
      const found = store.deployment(room.code, requireSlug(body.slug, '앱 주소'));
      if (!found) throw new HttpError(404, '배포한 앱을 찾을 수 없습니다.');
      if (typeof body.hidden !== 'boolean') throw new HttpError(400, 'hidden은 true 또는 false여야 합니다.');
      store.setDeploymentHidden(found.id, body.hidden);
      return { deployments: store.deploymentsInRoom(room.code).map((d) => hostDeployment(req, room, d)) };
    },

    'POST /api/dashboard/deployments/delete': async (req, res, body) => {
      const s = requireSession(req, 'host');
      const room = hostRoomOf(s, body.room);
      const found = store.deployment(room.code, requireSlug(body.slug, '앱 주소'));
      if (!found) throw new HttpError(404, '배포한 앱을 찾을 수 없습니다.');
      store.deleteDeployment(found.id);
      return { deployments: store.deploymentsInRoom(room.code).map((d) => hostDeployment(req, room, d)) };
    },
  };

  const bodyLimits = { 'POST /api/versions': HTML_BODY_LIMIT };

  // ── 공개 주소: /<강의 주소>/ 와 /<강의 주소>/<앱 주소>/ ──
  function sendPage(req, res, status, html, headers = {}) {
    res.writeHead(status, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      'content-security-policy': PAGE_CSP,
      'content-length': Buffer.byteLength(html),
      ...headers,
    });
    res.end(req.method === 'HEAD' ? undefined : html);
  }

  function redirect(req, res, location) {
    res.writeHead(301, { location, 'cache-control': 'no-store', 'content-length': 0 });
    res.end();
  }

  function notFoundPage(req, res, room = null) {
    const back = room?.slug ? `<p><a class="back" href="/${room.slug}/">${escapeHtml(room.slug)} 강의의 앱 목록으로 가기</a></p>` : '';
    const body = `<p class="brand">내 수업에 필요한 작은 도구 만들기</p><h1>주소를 찾을 수 없어요</h1>
<p>${room ? '이 강의에 그런 앱 주소가 없거나, 지금은 볼 수 없는 앱이에요.' : '강의 주소를 다시 확인해 주세요. 영어 소문자, 숫자, 하이픈(-)만 들어갑니다.'}</p>${back}`;
    sendPage(req, res, 404, page('주소를 찾을 수 없어요', body));
  }

  function servePublic(req, res, path) {
    const segments = path.split('/').slice(1);
    const lower = segments.map((x) => x.toLowerCase());
    if (lower.some((x, i) => x !== segments[i])) {
      const fixed = '/' + lower.join('/');
      if (lower.slice(0, 2).every((x) => x === '' || SLUG.test(x))) return redirect(req, res, fixed);
    }
    const [roomSlug, appSlug, rest] = segments;
    const room = store.roomBySlug(roomSlug);
    if (!room) return notFoundPage(req, res);
    if (segments.length === 1) return redirect(req, res, `/${roomSlug}/`);
    if (appSlug === '' && segments.length === 2) {
      const apps = store.deploymentsInRoom(room.code).filter((d) => !d.hidden);
      const items = apps.map((d) => `<li><a href="/${room.slug}/${d.slug}/"><strong>${escapeHtml(d.title)}</strong><span>${escapeHtml(d.nickname)} 선생님</span><code>/${room.slug}/${d.slug}/</code></a></li>`).join('');
      const body = `<p class="brand">내 수업에 필요한 작은 도구 만들기</p><h1>선생님들이 만든 수업 도구</h1>
<p>${escapeHtml(lectureUrl(req, room.slug))} · 앱 ${apps.length}개</p>
${apps.length ? `<ul>${items}</ul>` : '<p class="empty">아직 공개된 앱이 없어요. 배포한 앱이 생기면 여기에 나타납니다.</p>'}`;
      return sendPage(req, res, 200, page('선생님들이 만든 수업 도구', body));
    }
    if (!SLUG.test(appSlug ?? '') || segments.length > 3 || (segments.length === 3 && rest !== '')) return notFoundPage(req, res, room);
    const deployed = store.publicApp(room.code, appSlug);
    if (!deployed || deployed.hidden) return notFoundPage(req, res, room);
    if (segments.length === 2) return redirect(req, res, `/${roomSlug}/${appSlug}/`);
    return sendPage(req, res, 200, deployed.html, { 'content-security-policy': APP_CSP });
  }

  async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://localhost');
    const path = url.pathname;
    try {
      if (path === '/api' || path.startsWith('/api/')) {
        const routeKey = `${req.method} ${path}`;
        const route = routes[routeKey];
        if (!route) {
          const known = Object.keys(routes).some((k) => k.endsWith(` ${path}`));
          throw new HttpError(known ? 405 : 404, known ? '지원하지 않는 요청 방식입니다.' : '없는 API 주소입니다.');
        }
        let body = {};
        if (req.method === 'POST') {
          checkOrigin(req);
          body = await readJson(req, bodyLimits[routeKey] ?? BODY_LIMIT);
        }
        const result = await route(req, res, body, url);
        if (!res.headersSent) sendJson(res, 200, result);
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        throw new HttpError(405, '지원하지 않는 요청 방식입니다.');
      }
      const first = path.split('/')[1]?.toLowerCase() ?? '';
      if (path !== '/' && SLUG.test(first) && !reserved.has(first)) return servePublic(req, res, path);
      return await serveStatic(req, res, config.publicDir, path);
    } catch (err) {
      if (res.headersSent) return res.destroy();
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error('[server] 처리 중 오류:', err?.stack || err);
      return sendJson(res, 500, { error: '서버에서 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.' });
    }
  }

  const server = createServer((req, res) => {
    handle(req, res);
  });
  server.requestTimeout = Math.max(60_000, config.generateWaitMs + 30_000);
  server.headersTimeout = 30_000;

  return {
    server,
    store,
    generator,
    reserved,
    async close() {
      clearInterval(purgeTimer);
      const closed = new Promise((resolve) => server.close(() => resolve()));
      server.closeAllConnections();
      await closed;
      await Promise.allSettled([...jobs.values()].map((job) => job.promise));
      store.close();
    },
  };
}
