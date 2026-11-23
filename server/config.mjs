import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MODEL = 'solar-pro4';
export const DEFAULT_BASE_URL = 'https://api.upstage.ai/v1';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export function normalizeBaseUrl(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return DEFAULT_BASE_URL;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('UPSTAGE_BASE_URL 형식이 올바르지 않습니다.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('UPSTAGE_BASE_URL은 http 또는 https 주소여야 합니다.');
  }
  let path = url.pathname.replace(/\/+$/, '');
  if (path.endsWith('/chat/completions')) path = path.slice(0, -'/chat/completions'.length);
  if (!path.endsWith('/v1')) path += '/v1';
  return `${url.origin}${path}`;
}

/** 배포 주소의 기준. 경로가 붙어 있어도 origin만 쓴다. */
export function normalizePublicUrl(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('PUBLIC_URL 형식이 올바르지 않습니다. 예: https://vibecoding.alluser.kr');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('PUBLIC_URL은 http 또는 https 주소여야 합니다.');
  }
  return url.origin;
}

function intEnv(value, fallback, min, max, name) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} 값은 ${min}–${max} 사이의 정수여야 합니다.`);
  }
  return n;
}

export function loadConfig(env = process.env) {
  const model = String(env.UPSTAGE_SOLAR_MODEL || env.UPSTAGE_MODEL || MODEL).trim();
  if (model !== MODEL) {
    throw new Error(`이 연수는 ${MODEL} 모델만 사용합니다. UPSTAGE_SOLAR_MODEL 설정을 확인하세요.`);
  }
  const apiKey = String(env.UPSTAGE_API_KEY || '').trim();
  const practiceRequested = env.PRACTICE_MODE === '1';
  return {
    host: env.HOST || '127.0.0.1',
    port: intEnv(env.PORT, 3210, 0, 65535, 'PORT'),
    dataDir: resolve(env.DATA_DIR || resolve(ROOT, 'data')),
    publicDir: resolve(env.PUBLIC_DIR || resolve(ROOT, 'public')),
    hostPassword: String(env.HOST_PASSWORD || ''),
    apiKey,
    baseUrl: normalizeBaseUrl(env.UPSTAGE_BASE_URL),
    model: MODEL,
    practice: practiceRequested || !apiKey,
    practiceReason: practiceRequested ? 'PRACTICE_MODE=1' : !apiKey ? 'UPSTAGE_API_KEY 없음' : null,
    // 30명이 한꺼번에 보내도 대기열에서 차례를 기다린다. 한 번에 모델을 부르는 수만 제한한다.
    concurrency: intEnv(env.UPSTAGE_CONCURRENCY, 8, 1, 32, 'UPSTAGE_CONCURRENCY'),
    queueLimit: intEnv(env.UPSTAGE_QUEUE_LIMIT, 80, 1, 1000, 'UPSTAGE_QUEUE_LIMIT'),
    // 한 번의 생성(재시도 포함)에 쓰는 최대 시간. 대기열에서 기다린 시간은 넣지 않는다.
    timeoutMs: intEnv(env.UPSTAGE_TIMEOUT_MS, 180_000, 1_000, 600_000, 'UPSTAGE_TIMEOUT_MS'),
    maxTokens: intEnv(env.UPSTAGE_MAX_TOKENS, 8000, 500, 32_000, 'UPSTAGE_MAX_TOKENS'),
    retryBaseMs: intEnv(env.UPSTAGE_RETRY_BASE_MS, 2000, 0, 60_000, 'UPSTAGE_RETRY_BASE_MS'),
    // 프록시 시간 제한에 걸리지 않게 요청 하나는 이 시간까지만 붙잡고, 그 뒤에는 202로 다시 묻게 한다.
    generateWaitMs: intEnv(env.GENERATE_WAIT_MS, 20_000, 0, 120_000, 'GENERATE_WAIT_MS'),
    publicUrl: normalizePublicUrl(env.PUBLIC_URL),
    cookieSecure: env.COOKIE_SECURE === '1',
    trustProxy: env.TRUST_PROXY === '1',
  };
}
