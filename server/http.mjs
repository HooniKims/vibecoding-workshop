import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const BASE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
};

export function sendJson(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...BASE_HEADERS,
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

export async function readJson(req, limit) {
  const type = String(req.headers['content-type'] || '');
  if (!/^application\/json\b/i.test(type)) {
    throw new HttpError(415, 'JSON 형식(Content-Type: application/json)으로 보내 주세요.');
  }
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) {
    req.resume();
    throw new HttpError(413, '보낸 내용이 너무 깁니다. 줄여서 다시 보내 주세요.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw new HttpError(413, '보낸 내용이 너무 깁니다. 줄여서 다시 보내 주세요.');
    }
    chunks.push(chunk);
  }
  if (size === 0) return {};
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, '요청 내용을 읽지 못했습니다.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, '요청 내용은 객체여야 합니다.');
  }
  return body;
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k || k in out) continue;
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      /* 깨진 쿠키는 무시 */
    }
  }
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
};

function notFound(res, head) {
  const body = '찾을 수 없습니다.';
  res.writeHead(404, { ...BASE_HEADERS, 'content-type': 'text/plain; charset=utf-8', 'content-length': Buffer.byteLength(body) });
  res.end(head ? undefined : body);
}

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start;
  let end;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return null;
  return { start, end };
}

/** public 폴더의 파일을 보낸다. `/`와 `/host`는 index.html. Range 요청을 지원한다. */
export async function serveStatic(req, res, publicDir, pathname) {
  const head = req.method === 'HEAD';
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return notFound(res, head);
  }
  if (rel === '/' || rel === '/host' || rel === '/host/') rel = '/index.html';
  if (rel.includes('\0') || rel.split('/').some((seg) => seg.startsWith('.'))) return notFound(res, head);
  const file = normalize(join(publicDir, rel));
  if (!file.startsWith(publicDir + sep)) return notFound(res, head);

  let info;
  try {
    info = await stat(file);
  } catch {
    return notFound(res, head);
  }
  if (!info.isFile()) return notFound(res, head);

  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
  const revalidateOnReload = /^(?:text\/html|text\/css|text\/javascript)\b/.test(type);
  const headers = {
    ...BASE_HEADERS,
    'content-type': type,
    'accept-ranges': 'bytes',
    'last-modified': info.mtime.toUTCString(),
    etag,
    'cache-control': revalidateOnReload ? 'no-cache' : 'public, max-age=300',
  };

  if (!req.headers.range && req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }

  let start = 0;
  let end = info.size - 1;
  let status = 200;
  if (req.headers.range && info.size > 0) {
    const range = parseRange(req.headers.range, info.size);
    if (!range) {
      res.writeHead(416, { ...headers, 'content-range': `bytes */${info.size}` });
      return res.end();
    }
    ({ start, end } = range);
    status = 206;
    headers['content-range'] = `bytes ${start}-${end}/${info.size}`;
  }
  headers['content-length'] = info.size === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);
  if (head || info.size === 0) return res.end();
  try {
    await pipeline(createReadStream(file, { start, end }), res);
  } catch {
    /* 재생 중 탐색 등으로 클라이언트가 연결을 끊은 경우 */
  }
}
