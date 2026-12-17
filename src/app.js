// Express 앱 구성. DB를 인자로 받아, 테스트에서는 메모리 DB를 넣어 쓸 수 있다.
const path = require('path');
const express = require('express');
const session = require('express-session');
const config = require('./config');
const { SqliteSessionStore, ONE_DAY_MS } = require('./db/session-store');
const { loadUser } = require('./middlewares/auth');
const { securityHeaders } = require('./middlewares/security-headers');
const { createLoginLimiter } = require('./middlewares/login-limiter');
const { createRequestLogger } = require('./middlewares/request-logger');
const { apiNotFound, errorHandler } = require('./middlewares/error-handler');
const authRouter = require('./routes/auth');
const roomsRouter = require('./routes/rooms');
const reservationsRouter = require('./routes/reservations');

// logRequest: API 요청 기록 함수. 테스트에서는 출력이 섞이지 않게 기본으로 끈다.
function createApp({
  db,
  loginLimiter = createLoginLimiter(),
  logRequest = config.env === 'test' ? null : console.log,
}) {
  const app = express();
  app.locals.db = db;
  app.locals.loginLimiter = loginLimiter; // 로그인 연속 실패 제한
  // server.js 에서 만료 세션을 주기적으로 정리할 수 있도록 노출한다.
  app.locals.sessionStore = new SqliteSessionStore(db);

  app.disable('x-powered-by'); // 서버 종류(Express)를 응답 헤더로 알리지 않는다
  app.use(securityHeaders);
  if (logRequest) app.use(createRequestLogger(logRequest));
  app.use(express.json({ limit: '100kb' }));
  app.use(
    session({
      name: 'sid',
      secret: config.sessionSecret,
      store: app.locals.sessionStore,
      resave: false,
      saveUninitialized: false, // 로그인 전에는 세션을 만들지 않는다
      cookie: {
        httpOnly: true, // 브라우저 스크립트에서 쿠키를 읽을 수 없게
        sameSite: 'lax', // 다른 사이트에서 보낸 요청에는 쿠키를 붙이지 않게
        maxAge: ONE_DAY_MS,
      },
    }),
  );
  app.use(loadUser);

  // 배포 후 서버가 살아 있는지 확인하는 용도. DB 응답까지 확인한다.
  // 실패하면 503 이라 deploy.sh 의 curl -f 가 배포 실패로 알려준다.
  app.get('/api/health', (req, res) => {
    try {
      db.prepare('SELECT 1').get();
    } catch {
      return res.status(503).json({ ok: false, db: 'error' });
    }
    return res.json({ ok: true, db: 'ok', uptimeSec: Math.round(process.uptime()) });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/reservations', reservationsRouter);
  app.use('/api', apiNotFound);

  // 일부 브라우저는 link 태그와 상관없이 /favicon.ico 를 요청하므로 같은 아이콘을 돌려준다
  app.get('/favicon.ico', (req, res) => res.type('image/svg+xml').sendFile(path.join(__dirname, '..', 'public', 'favicon.svg')));

  // 화면 파일 (public 폴더)
  app.use(express.static(path.join(__dirname, '..', 'public')));
  // 없는 화면 주소는 안내 페이지로 (API 404 는 위에서 JSON 으로 처리)
  app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '..', 'public', '404.html')));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
