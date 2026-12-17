// 브라우저 보안 헤더. 외부 라이브러리 없이 필요한 것만 직접 설정한다.
//  - CSP: 같은 서버의 스크립트·스타일만 실행 (XSS 로 주입된 인라인 스크립트 차단)
//  - frame-ancestors / X-Frame-Options: 다른 사이트가 iframe 으로 감싸는 클릭재킹 방지
//  - nosniff: 응답을 다른 형식으로 추측해 실행하지 않게
//  - Referrer-Policy: 다른 사이트로 이동할 때 주소 전체를 넘기지 않게
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  next();
}

module.exports = { securityHeaders, CSP };
