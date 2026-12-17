// 비밀번호 변경 API 테스트
const request = require('supertest');
const { createTestContext, createUser, loginAs, countRows, DEFAULT_PASSWORD } = require('./helpers');

const NEW_PASSWORD = 'new-password-456';

describe('PATCH /api/auth/password', () => {
  let db;
  let app;
  beforeEach(() => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'student@example.com' });
  });

  const change = (agent, body) => agent.patch('/api/auth/password').send(body);

  test('로그인하지 않으면 401', async () => {
    const res = await change(request(app), { currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(401);
  });

  test('변경 후 새 비밀번호로만 로그인된다', async () => {
    const agent = await loginAs(app, 'student@example.com');
    const res = await change(agent, { currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);

    const login = (password) => request(app).post('/api/auth/login').send({ email: 'student@example.com', password });
    expect((await login(DEFAULT_PASSWORD)).status).toBe(401);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
  });

  test('현재 비밀번호가 틀리면 400, 비밀번호는 그대로', async () => {
    const agent = await loginAs(app, 'student@example.com');
    const res = await change(agent, { currentPassword: 'wrong-password', newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WRONG_CURRENT_PASSWORD');
    await loginAs(app, 'student@example.com'); // 기존 비밀번호로 여전히 로그인 가능
  });

  test('새 비밀번호가 8자 미만이거나 현재와 같으면 400', async () => {
    const agent = await loginAs(app, 'student@example.com');
    expect((await change(agent, { currentPassword: DEFAULT_PASSWORD, newPassword: 'short' })).body.error.code)
      .toBe('VALIDATION_ERROR');
    expect((await change(agent, { currentPassword: DEFAULT_PASSWORD, newPassword: DEFAULT_PASSWORD })).body.error.code)
      .toBe('SAME_PASSWORD');
  });

  test('다른 기기의 로그인은 끊기고 지금 세션은 유지된다', async () => {
    const phone = await loginAs(app, 'student@example.com');
    const laptop = await loginAs(app, 'student@example.com');
    createUser(db, { email: 'other@example.com' });
    const other = await loginAs(app, 'other@example.com');
    expect(countRows(db, 'sessions')).toBe(3);

    await change(laptop, { currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD }).expect(200);

    expect((await laptop.get('/api/auth/me')).status).toBe(200);
    expect((await phone.get('/api/auth/me')).status).toBe(401);
    expect((await other.get('/api/auth/me')).status).toBe(200); // 다른 사용자는 영향 없음
  });

  test('비밀번호는 해시로 저장된다', async () => {
    const agent = await loginAs(app, 'student@example.com');
    await change(agent, { currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD }).expect(200);
    const { password_hash: hash } = db.prepare("SELECT password_hash FROM users WHERE email = 'student@example.com'").get();
    expect(hash).not.toContain(NEW_PASSWORD);
    expect(hash).toMatch(/^\$2[aby]\$/);
  });
});
