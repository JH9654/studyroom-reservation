// 서버 실행 진입점: npm start
const config = require('./config');
const { openDb } = require('./db');
const { migrate } = require('./db/migrate');
const { createApp } = require('./app');

const db = openDb(config.dbPath);
// 아직 적용하지 않은 마이그레이션이 있으면 시작할 때 적용한다.
const applied = migrate(db);
if (applied.length > 0) console.log(`[server] 마이그레이션 적용: ${applied.join(', ')}`);

const app = createApp({ db });

// 만료된 로그인 세션 정리: 시작할 때 한 번, 이후 1시간마다
function clearExpiredSessions() {
  const removed = app.locals.sessionStore.clearExpired();
  if (removed > 0) console.log(`[server] 만료 세션 ${removed}개 정리`);
}
clearExpiredSessions();
setInterval(clearExpiredSessions, 60 * 60 * 1000).unref();

// 0.0.0.0 으로 열어야 같은 컴퓨터(localhost)뿐 아니라 외부에서도 접속할 수 있다.
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`[server] http://localhost:${config.port} (${config.env})`);
});

// pm2 재시작·Ctrl+C 때 진행 중인 요청을 마치고 DB를 닫는다.
function shutdown(signal) {
  console.log(`[server] ${signal} 수신, 종료합니다.`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
