// 공통 에러 응답 형식 테스트
const express = require('express');
const request = require('supertest');
const { apiNotFound, errorHandler } = require('../src/middlewares/error-handler');
const { conflict } = require('../src/errors');

// 에러 핸들러만 붙인 작은 앱
function buildApp(route) {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.post('/api/echo', (req, res) => res.json(req.body));
  if (route) app.get('/api/test', route);
  app.use('/api', apiNotFound);
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  test('AppError 는 지정한 상태 코드와 { error: { code, message } } 로 응답', async () => {
    const app = buildApp(() => {
      throw conflict('ROOM_TIME_TAKEN', '해당 시간에 이미 승인된 예약이 있습니다.');
    });
    const res = await request(app).get('/api/test');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'ROOM_TIME_TAKEN', message: '해당 시간에 이미 승인된 예약이 있습니다.' },
    });
  });

  test('async 함수에서 던진 에러도 처리된다 (Express 5)', async () => {
    const app = buildApp(async () => {
      throw conflict('X', 'async 오류');
    });
    expect((await request(app).get('/api/test')).status).toBe(409);
  });

  test('예상하지 못한 오류는 500, 내부 메시지를 노출하지 않는다', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const app = buildApp(() => {
      throw new Error('SQLITE_CORRUPT: secret table detail');
    });
    const res = await request(app).get('/api/test');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('SQLITE');
    expect(spy).toHaveBeenCalled(); // 서버 로그에는 남긴다
    spy.mockRestore();
  });

  test('깨진 JSON 은 400 INVALID_JSON', async () => {
    const res = await request(buildApp())
      .post('/api/echo')
      .set('Content-Type', 'application/json')
      .send('{"a":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  test('너무 큰 본문은 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(buildApp())
      .post('/api/echo')
      .send({ text: 'x'.repeat(5000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('apiNotFound', () => {
  test('없는 API 경로는 404 NOT_FOUND (JSON)', async () => {
    const res = await request(buildApp()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
