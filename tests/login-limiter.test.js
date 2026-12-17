// 로그인 연속 실패 제한 테스트
const request = require('supertest');
const { createApp } = require('../src/app');
const { createLoginLimiter } = require('../src/middlewares/login-limiter');
const { createTestContext, createUser, DEFAULT_PASSWORD } = require('./helpers');

describe('createLoginLimiter (단위)', () => {
  let clock;
  let limiter;
  beforeEach(() => {
    clock = 0;
    limiter = createLoginLimiter({ maxFailures: 3, windowMs: 60_000, now: () => clock });
  });

  test('허용 횟수만큼 실패하면 막힌다', () => {
    for (let i = 0; i < 3; i += 1) {
      expect(() => limiter.check('k')).not.toThrow();
      limiter.fail('k');
    }
    expect(() => limiter.check('k')).toThrow(expect.objectContaining({ status: 429, code: 'TOO_MANY_ATTEMPTS' }));
  });

  test('기간이 지나면 다시 시도할 수 있고 기록도 지워진다', () => {
    for (let i = 0; i < 3; i += 1) limiter.fail('k');
    clock = 60_000;
    expect(() => limiter.check('k')).not.toThrow();
    expect(limiter.size()).toBe(0);
  });

  test('성공하면 실패 기록이 초기화된다', () => {
    limiter.fail('k');
    limiter.fail('k');
    limiter.succeed('k');
    limiter.fail('k');
    limiter.fail('k');
    expect(() => limiter.check('k')).not.toThrow();
  });

  test('키(IP·이메일)마다 따로 센다', () => {
    for (let i = 0; i < 3; i += 1) limiter.fail('a');
    expect(() => limiter.check('b')).not.toThrow();
  });

  test('안내 메시지에 남은 시간(분)을 알려준다', () => {
    limiter = createLoginLimiter({ maxFailures: 1, windowMs: 10 * 60_000, now: () => clock });
    limiter.fail('k');
    clock = 4 * 60_000 + 1;
    expect(() => limiter.check('k')).toThrow('6분 후에 다시 시도해주세요.');
  });
});

describe('POST /api/auth/login 시도 제한', () => {
  let app;
  beforeEach(() => {
    const ctx = createTestContext();
    createUser(ctx.db, { email: 'student@example.com' });
    app = createApp({ db: ctx.db, loginLimiter: createLoginLimiter({ maxFailures: 3 }) });
  });

  const tryLogin = (password, email = 'student@example.com') =>
    request(app).post('/api/auth/login').send({ email, password });

  test('3번 틀리면 올바른 비밀번호도 429 로 막힌다', async () => {
    for (let i = 0; i < 3; i += 1) expect((await tryLogin('wrong-password')).status).toBe(401);
    const res = await tryLogin(DEFAULT_PASSWORD);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });

  test('막히기 전에 성공하면 실패 횟수가 초기화된다', async () => {
    await tryLogin('wrong-password');
    await tryLogin('wrong-password');
    expect((await tryLogin(DEFAULT_PASSWORD)).status).toBe(200);
    await tryLogin('wrong-password');
    await tryLogin('wrong-password');
    expect((await tryLogin(DEFAULT_PASSWORD)).status).toBe(200);
  });

  test('이메일 대소문자를 바꿔도 같은 계정으로 센다', async () => {
    await tryLogin('wrong-password', 'Student@Example.com');
    await tryLogin('wrong-password', 'STUDENT@example.com');
    await tryLogin('wrong-password');
    expect((await tryLogin(DEFAULT_PASSWORD)).status).toBe(429);
  });

  test('형식 오류(400)는 실패 횟수에 넣지 않는다', async () => {
    for (let i = 0; i < 5; i += 1) await request(app).post('/api/auth/login').send({ email: 'student@example.com' });
    expect((await tryLogin(DEFAULT_PASSWORD)).status).toBe(200);
  });
});
