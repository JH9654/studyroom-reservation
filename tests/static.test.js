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

describe('없는 주소', () => {
  test('화면 주소는 404 안내 페이지(HTML)', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/no-such-page.html');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('페이지를 찾을 수 없습니다');
  });

  test('API 주소는 그대로 JSON 404', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/no-such-api');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
