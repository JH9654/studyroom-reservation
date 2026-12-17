// 상태 확인 API 테스트
const request = require('supertest');
const { createTestContext } = require('./helpers');

describe('GET /api/health', () => {
  test('로그인 없이 호출 가능, DB 정상이면 200', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, db: 'ok' });
    expect(typeof res.body.uptimeSec).toBe('number');
  });

  test('DB 연결이 끊기면 503', async () => {
    const { app, db } = createTestContext();
    db.close();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, db: 'error' });
  });
});
