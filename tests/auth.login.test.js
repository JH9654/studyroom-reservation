// 로그인·로그아웃·세션 인증 검증
const request = require('supertest');
const { createTestContext, createUser, loginAs } = require('./helpers');

describe('로그인과 세션', () => {
  let db;
  let app;
  beforeEach(() => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'kim@example.com', name: '김학생' });
  });

  test('정상 로그인: 200, 이후 /me 로 내 정보를 볼 수 있다', async () => {
    const agent = await loginAs(app, 'kim@example.com');
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toMatchObject({ email: 'kim@example.com', role: 'STUDENT' });
  });

  test('비밀번호가 틀리면 401, 이메일이 없을 때와 같은 메시지', async () => {
    const wrongPw = await request(app)
      .post('/api/auth/login')
      .send({ email: 'kim@example.com', password: 'wrong-password' })
      .expect(401);
    const noUser = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })
      .expect(401);

    expect(wrongPw.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(noUser.body.error).toEqual(wrongPw.body.error);
  });

  test('로그인하지 않으면 /me 는 401', async () => {
    const res = await request(app).get('/api/auth/me').expect(401);
    expect(res.body.error.code).toBe('LOGIN_REQUIRED');
  });

  test('로그아웃하면 같은 쿠키로 다시 접근할 수 없다', async () => {
    const agent = await loginAs(app, 'kim@example.com');
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/auth/me').expect(401);
  });

  test('세션은 DB(sessions 테이블)에 저장된다', async () => {
    await loginAs(app, 'kim@example.com');
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(1);
  });

  test('세션의 사용자가 DB에서 사라지면 더 이상 인증되지 않는다', async () => {
    const agent = await loginAs(app, 'kim@example.com');
    db.prepare('DELETE FROM users WHERE email = ?').run('kim@example.com');
    await agent.get('/api/auth/me').expect(401);
  });

  test('없는 API 경로는 404 JSON', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
