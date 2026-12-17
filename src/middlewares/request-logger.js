// API 요청 기록: 메서드, 경로, 상태 코드, 처리 시간, 사용자 ID 를 한 줄로 남긴다.
// pm2 logs 로 배포 서버의 오류·느린 요청을 추적하는 용도. 화면 파일(css·js) 요청은 남기지 않는다.
// 비밀번호 같은 요청 본문은 기록하지 않는다.
function createRequestLogger(write = console.log) {
  return function requestLogger(req, res, next) {
    if (!req.originalUrl.startsWith('/api/')) return next();
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const user = req.user ? ` user=${req.user.id}` : '';
      write(`[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms${user}`);
    });
    return next();
  };
}

module.exports = { createRequestLogger };
