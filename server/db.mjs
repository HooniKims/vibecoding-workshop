import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomInt, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { htmlTitle } from './html-rules.mjs';
import { legacyAppHtml } from './mock-apps.mjs';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const DEPLOY_LIMIT = 3;

const BASE_SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 3000;
CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY,
  slide INTEGER NOT NULL DEFAULT 1,
  step INTEGER NOT NULL DEFAULT 0,
  deadline INTEGER,
  open INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  help INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS participants_room ON participants(room_code, created_at);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('host', 'participant')),
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  participant_id TEXT REFERENCES participants(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
`;

const VERSIONS_TABLE = (name) => `
CREATE TABLE ${name} (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  previous_id TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('upstage', 'practice', 'manual')),
  html TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (participant_id, request_id)
)`;

const DEPLOY_SCHEMA = `
CREATE INDEX IF NOT EXISTS versions_participant ON versions(participant_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS rooms_slug ON rooms(slug) WHERE slug IS NOT NULL;
CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES versions(id) ON DELETE CASCADE,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (room_code, slug)
);
CREATE INDEX IF NOT EXISTS deployments_participant ON deployments(participant_id);
`;

const columns = (db, table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);

/**
 * 예전 DB(JSON 화면 정의를 담던 versions.app)를 HTML 버전으로 옮긴다.
 * 이전 앱은 같은 내용으로 실행되는 HTML로 바꿔 두어 목록과 대화 기록이 이어진다.
 */
function migrate(db) {
  if (!columns(db, 'rooms').includes('slug')) db.exec('ALTER TABLE rooms ADD COLUMN slug TEXT');
  const existing = columns(db, 'versions');
  if (existing.length === 0) {
    db.exec(VERSIONS_TABLE('versions'));
    return;
  }
  if (existing.includes('html')) return;
  const rows = db.prepare('SELECT rowid AS rid, * FROM versions ORDER BY rowid').all();
  db.exec('BEGIN');
  try {
    db.exec(VERSIONS_TABLE('versions_v2'));
    const insert = db.prepare(`INSERT INTO versions_v2 (id, participant_id, request_id, previous_id, mode, html, title, prompt, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of rows) {
      let app = null;
      try { app = JSON.parse(r.app); } catch { /* 깨진 앱 정의는 빈 앱으로 옮긴다. */ }
      const html = legacyAppHtml(app);
      const mode = r.mode === 'upstage' ? 'upstage' : 'practice';
      insert.run(r.id, r.participant_id, r.request_id, r.previous_id ?? null, mode, html, htmlTitle(html), r.prompt ?? null, r.created_at);
    }
    db.exec('DROP TABLE versions');
    db.exec('ALTER TABLE versions_v2 RENAME TO versions');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function roomRow(r) {
  return r && {
    code: r.code,
    slide: r.slide,
    step: r.step,
    deadline: r.deadline ?? null,
    open: r.open === 1,
    slug: r.slug ?? null,
    createdAt: r.created_at,
  };
}

function versionRow(r) {
  return r && {
    id: r.id, html: r.html, title: r.title, mode: r.mode, createdAt: r.created_at,
    prompt: r.prompt, previousId: r.previous_id, requestId: r.request_id,
  };
}

function deploymentRow(r) {
  return r && {
    id: r.id, roomCode: r.room_code, slug: r.slug, participantId: r.participant_id, versionId: r.version_id,
    hidden: r.hidden === 1, createdAt: r.created_at, updatedAt: r.updated_at,
    ...(r.title !== undefined ? { title: r.title } : {}),
    ...(r.nickname !== undefined ? { nickname: r.nickname } : {}),
    ...(r.version_no !== undefined ? { versionNo: r.version_no } : {}),
  };
}

// 참가자별 버전 번호(v1, v2 …)는 만든 순서다.
const VERSION_NO = `(SELECT COUNT(*) FROM versions v2 WHERE v2.participant_id = v.participant_id
  AND (v2.created_at < v.created_at OR (v2.created_at = v.created_at AND v2.rowid <= v.rowid)))`;

export function openStore(dataDir, { now = Date.now } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'vibe.sqlite'));
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec(BASE_SCHEMA);
  migrate(db);
  db.exec(DEPLOY_SCHEMA);
  db.exec('PRAGMA foreign_keys = ON');

  const q = {
    latestRoom: db.prepare('SELECT * FROM rooms ORDER BY created_at DESC, rowid DESC LIMIT 1'),
    room: db.prepare('SELECT * FROM rooms WHERE code = ?'),
    roomBySlug: db.prepare('SELECT * FROM rooms WHERE slug = ?'),
    rooms: db.prepare(`
      SELECT r.*, (SELECT COUNT(*) FROM participants p WHERE p.room_code = r.code) AS participants,
        (SELECT COUNT(*) FROM deployments d WHERE d.room_code = r.code) AS deployments
      FROM rooms r ORDER BY r.created_at DESC, r.rowid DESC LIMIT 100`),
    insertRoom: db.prepare('INSERT INTO rooms (code, slug, created_at, updated_at) VALUES (?, ?, ?, ?)'),
    setRoomSlug: db.prepare('UPDATE rooms SET slug = ?, updated_at = ? WHERE code = ?'),
    deleteRoom: db.prepare('DELETE FROM rooms WHERE code = ?'),
    insertParticipant: db.prepare(
      'INSERT INTO participants (id, room_code, nickname, created_at) VALUES (?, ?, ?, ?)'),
    participant: db.prepare('SELECT * FROM participants WHERE id = ?'),
    setHelp: db.prepare('UPDATE participants SET help = ? WHERE id = ?'),
    insertSession: db.prepare(
      'INSERT INTO sessions (token_hash, role, room_code, participant_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)'),
    session: db.prepare('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    insertVersion: db.prepare(
      'INSERT INTO versions (id, participant_id, request_id, previous_id, mode, html, title, prompt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    versionById: db.prepare('SELECT * FROM versions WHERE id = ? AND participant_id = ?'),
    versionByRequest: db.prepare('SELECT * FROM versions WHERE participant_id = ? AND request_id = ?'),
    versions: db.prepare('SELECT * FROM versions WHERE participant_id = ? ORDER BY created_at, rowid'),
    dashboard: db.prepare(`
      SELECT p.id, p.nickname, p.help, (SELECT COUNT(*) FROM versions v WHERE v.participant_id = p.id) AS versions
      FROM participants p WHERE p.room_code = ? ORDER BY p.created_at, p.rowid`),
    deployment: db.prepare('SELECT * FROM deployments WHERE room_code = ? AND slug = ?'),
    deploymentsInRoom: db.prepare(`
      SELECT d.*, v.title, p.nickname, ${VERSION_NO} AS version_no
      FROM deployments d JOIN versions v ON v.id = d.version_id JOIN participants p ON p.id = d.participant_id
      WHERE d.room_code = ? ORDER BY d.created_at, d.rowid`),
    deploymentsOf: db.prepare(`
      SELECT d.*, v.title, ${VERSION_NO} AS version_no
      FROM deployments d JOIN versions v ON v.id = d.version_id
      WHERE d.participant_id = ? ORDER BY d.created_at, d.rowid`),
    countDeploymentsOf: db.prepare('SELECT COUNT(*) AS n FROM deployments WHERE participant_id = ?'),
    countDeploymentsInRoom: db.prepare('SELECT COUNT(*) AS n FROM deployments WHERE room_code = ?'),
    insertDeployment: db.prepare(`INSERT INTO deployments (id, room_code, slug, participant_id, version_id, hidden, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)`),
    redeploy: db.prepare('UPDATE deployments SET version_id = ?, updated_at = ? WHERE id = ?'),
    setHidden: db.prepare('UPDATE deployments SET hidden = ?, updated_at = ? WHERE id = ?'),
    deleteDeployment: db.prepare('DELETE FROM deployments WHERE id = ?'),
    publicApp: db.prepare(`
      SELECT d.*, v.html, v.title FROM deployments d JOIN versions v ON v.id = d.version_id
      WHERE d.room_code = ? AND d.slug = ?`),
  };

  function newRoomCode() {
    for (let i = 0; i < 50; i++) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      if (!q.room.get(code)) return code;
    }
    throw new Error('수업 코드를 만들지 못했습니다.');
  }

  function createRoom(slug = null) {
    const code = newRoomCode();
    const t = now();
    q.insertRoom.run(code, slug, t, t);
    return roomRow(q.room.get(code));
  }

  return {
    db,
    close: () => db.close(),

    /** 가장 최근 방을 돌려주고, 없으면 새로 만든다. */
    hostRoom() {
      const existing = q.latestRoom.get();
      return existing ? roomRow(existing) : createRoom();
    },
    createRoom,
    room: (code) => roomRow(q.room.get(code)),
    roomBySlug: (slug) => roomRow(q.roomBySlug.get(slug)),
    rooms: () => q.rooms.all().map((r) => ({ ...roomRow(r), participants: r.participants, deployments: r.deployments })),
    /** 수업 하나를 지운다. 참가자·세션·버전·배포는 외래 키 CASCADE로 함께 지워진다. */
    deleteRoom: (code) => q.deleteRoom.run(code).changes > 0,
    setRoomSlug(code, slug) {
      q.setRoomSlug.run(slug, now(), code);
      return roomRow(q.room.get(code));
    },
    updateRoom(code, patch) {
      const sets = [];
      const values = [];
      for (const key of ['slide', 'step', 'deadline', 'open']) {
        if (key in patch) {
          sets.push(`${key} = ?`);
          values.push(key === 'open' ? (patch.open ? 1 : 0) : patch[key]);
        }
      }
      if (sets.length) {
        db.prepare(`UPDATE rooms SET ${sets.join(', ')}, updated_at = ? WHERE code = ?`)
          .run(...values, now(), code);
      }
      return roomRow(q.room.get(code));
    },

    addParticipant(roomCode, nickname) {
      const id = randomUUID();
      q.insertParticipant.run(id, roomCode, nickname, now());
      return { id, nickname };
    },
    participant(id) {
      const r = q.participant.get(id);
      return r && { id: r.id, nickname: r.nickname, roomCode: r.room_code, help: r.help === 1 };
    },
    setHelp: (id, active) => q.setHelp.run(active ? 1 : 0, id),

    createSession(tokenHash, { role, roomCode, participantId = null }) {
      const t = now();
      q.insertSession.run(tokenHash, role, roomCode, participantId, t, t + SESSION_TTL_MS);
    },
    session(tokenHash) {
      const r = q.session.get(tokenHash, now());
      return r && { role: r.role, roomCode: r.room_code, participantId: r.participant_id };
    },
    deleteSession: (tokenHash) => q.deleteSession.run(tokenHash),
    purgeSessions: () => q.purgeSessions.run(now()),

    /** 같은 참가자의 같은 requestId가 이미 있으면 그 버전을 돌려준다. */
    insertVersion({ participantId, requestId, previousId = null, mode, html, prompt = null }) {
      const existing = q.versionByRequest.get(participantId, requestId);
      if (existing) return versionRow(existing);
      const id = randomUUID();
      q.insertVersion.run(id, participantId, requestId, previousId, mode, html, htmlTitle(html), prompt, now());
      return versionRow(q.versionById.get(id, participantId));
    },
    version: (id, participantId) => versionRow(q.versionById.get(id, participantId)),
    versionByRequest: (participantId, requestId) =>
      versionRow(q.versionByRequest.get(participantId, requestId)),
    versions: (participantId) => q.versions.all(participantId).map(versionRow),
    dashboard: (roomCode) => q.dashboard.all(roomCode).map((r) => ({
      id: r.id, nickname: r.nickname, versions: r.versions, help: r.help === 1,
    })),

    deployment: (roomCode, slug) => deploymentRow(q.deployment.get(roomCode, slug)),
    deploymentsInRoom: (roomCode) => q.deploymentsInRoom.all(roomCode).map(deploymentRow),
    deploymentsOf: (participantId) => q.deploymentsOf.all(participantId).map(deploymentRow),
    countDeploymentsOf: (participantId) => q.countDeploymentsOf.get(participantId).n,
    countDeploymentsInRoom: (roomCode) => q.countDeploymentsInRoom.get(roomCode).n,
    insertDeployment({ roomCode, slug, participantId, versionId }) {
      const id = randomUUID();
      const t = now();
      q.insertDeployment.run(id, roomCode, slug, participantId, versionId, t, t);
      return deploymentRow(q.deployment.get(roomCode, slug));
    },
    redeploy(id, versionId) {
      q.redeploy.run(versionId, now(), id);
    },
    setDeploymentHidden(id, hidden) {
      q.setHidden.run(hidden ? 1 : 0, now(), id);
    },
    deleteDeployment: (id) => q.deleteDeployment.run(id),
    publicApp(roomCode, slug) {
      const r = q.publicApp.get(roomCode, slug);
      return r && { ...deploymentRow(r), html: r.html, title: r.title };
    },
  };
}
