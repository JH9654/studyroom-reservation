// 보안 헤더 테스트
const request = require('supertest');
const { createTestContext } = require('./helpers');

describe('보안 헤더', () => {
  let app;
  beforeEach(() => {
    ({ app } = createTestContext());
  });

  test.each(['/', '/api/health', '/api/nope'])('%s 응답에 보안 헤더가 붙는다', async (path) => {
    const res = await request(app).get(path);
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('same-origin');
  });

  test('서버 종류(X-Powered-By)를 노출하지 않는다', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CSP 가 인라인 스크립트·스타일을 허용하지 않는다', async () => {
    const csp = (await request(app).get('/')).headers['content-security-policy'];
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });
});
