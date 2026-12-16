// 회원가입 규칙 U1~U3 검증
const request = require('supertest');
const { createTestContext } = require('./helpers');

describe('POST /api/auth/signup', () => {
  let db;
  let app;
  beforeEach(() => {
    ({ db, app } = createTestContext());
  });

  const valid = { email: 'kim@example.com', password: 'password123', name: '김학생' };

  test('정상 가입: 201, 학생으로 생성되고 바로 로그인된다', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/signup').send(valid).expect(201);

    expect(res.body.user).toMatchObject({ email: 'kim@example.com', name: '김학생', role: 'STUDENT' });
    expect(res.body.user.password_hash).toBeUndefined();

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe('kim@example.com');
  });

  test('U2: 비밀번호는 원문이 아닌 bcrypt 해시로 저장된다', async () => {
    await request(app).post('/api/auth/signup').send(valid).expect(201);

    const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get(valid.email);
    expect(row.password_hash).not.toBe(valid.password);
    expect(row.password_hash).toMatch(/^\$2[aby]\$/);
  });

  test('U1: 같은 이메일로 다시 가입하면 409, 사용자는 1명만 남는다', async () => {
    await request(app).post('/api/auth/signup').send(valid).expect(201);
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...valid, email: 'KIM@example.com' }) // 대소문자만 다른 이메일도 같은 이메일로 본다
      .expect(409);

    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(1);
  });

  test('U3: role 을 ADMIN 으로 보내도 학생으로 가입된다', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...valid, role: 'ADMIN' })
      .expect(201);
    expect(res.body.user.role).toBe('STUDENT');
  });

  test.each([
    ['이메일 누락', { password: 'password123', name: '김' }],
    ['이메일 형식 오류', { email: 'not-an-email', password: 'password123', name: '김' }],
    ['비밀번호 8자 미만', { email: 'a@example.com', password: 'short', name: '김' }],
    ['이름 누락', { email: 'a@example.com', password: 'password123' }],
    ['이름이 공백뿐', { email: 'a@example.com', password: 'password123', name: '   ' }],
  ])('입력 오류(%s)는 400 이고 저장되지 않는다', async (_label, body) => {
    const res = await request(app).post('/api/auth/signup').send(body).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toEqual(expect.any(String));
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(0);
  });

  test('JSON 형식이 깨진 요청은 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
