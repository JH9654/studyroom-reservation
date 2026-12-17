// API 요청 기록 테스트
const request = require('supertest');
const { createApp } = require('../src/app');
const { createTestContext, createUser, DEFAULT_PASSWORD } = require('./helpers');

describe('요청 기록', () => {
  let app;
  let lines;
  beforeEach(() => {
    const { db } = createTestContext();
    createUser(db, { email: 'student@example.com' });
    lines = [];
    app = createApp({ db, logRequest: (line) => lines.push(line) });
  });

  test('API 요청은 메서드·경로·상태·처리 시간을 남긴다', async () => {
    await request(app).get('/api/rooms');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[api\] GET \/api\/rooms 401 \d+\.\dms$/);
  });

  test('로그인한 요청은 사용자 ID 를 남기고, 비밀번호는 남기지 않는다', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'student@example.com', password: DEFAULT_PASSWORD });
    await agent.get('/api/auth/me');
    expect(lines[1]).toMatch(/GET \/api\/auth\/me 200 .* user=1$/);
    expect(lines.join('\n')).not.toContain(DEFAULT_PASSWORD);
  });

  test('화면 파일 요청은 남기지 않는다', async () => {
    await request(app).get('/css/style.css');
    await request(app).get('/');
    expect(lines).toHaveLength(0);
  });
});
