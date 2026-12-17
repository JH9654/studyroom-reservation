// 화면 파일 제공 테스트
const request = require('supertest');
const { createTestContext } = require('./helpers');

describe('화면 파일', () => {
  let app;
  beforeEach(() => {
    ({ app } = createTestContext());
  });

  test('첫 화면(로그인)은 HTML', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
  });

  test.each(['/favicon.svg', '/favicon.ico'])('%s 아이콘을 SVG 로 제공', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
  });
});
