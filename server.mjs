// 교사 연수 강의 서버. `.env`는 npm 스크립트의 --env-file-if-exists로 읽는다.
import { loadConfig } from './server/config.mjs';
import { createApp } from './server/app.mjs';

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[server] 설정 오류: ${err.message}`);
  process.exit(1);
}

const app = createApp({ config });

app.server.listen(config.port, config.host, () => {
  const { port } = app.server.address();
  const mode = config.practice ? `연습용 예제(${config.practiceReason})` : `Upstage ${config.model}`;
  console.log(`[server] http://${config.host}:${port} · 생성 방식: ${mode}`);
  if (!config.hostPassword) console.warn('[server] HOST_PASSWORD가 비어 있어 강사 로그인이 막혀 있습니다.');
});

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    if (closing) return;
    closing = true;
    console.log(`[server] ${signal} 받음, 종료합니다.`);
    const force = setTimeout(() => process.exit(1), 5000);
    force.unref();
    await app.close().catch(() => {});
    process.exit(0);
  });
}
