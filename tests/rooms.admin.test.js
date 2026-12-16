// 스터디룸 조회·등록·수정과 관리자 권한 검증 (S1, S2)
const request = require('supertest');
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, countRows, loginAs,
} = require('./helpers');

describe('스터디룸 관리', () => {
  let db;
  let app;
  let admin;
  let student;
  let studentId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    studentId = createUser(db, { email: 'kim@example.com' }).id;
    admin = await loginAs(app, 'admin@example.com');
    student = await loginAs(app, 'kim@example.com');
  });

  describe('조회', () => {
    beforeEach(() => {
      createRoom(db, { name: '세미나실 A' });
      createRoom(db, { name: '닫힌 방', isActive: false });
    });

    test('로그인하지 않으면 401', async () => {
      await request(app).get('/api/rooms').expect(401);
    });

    test('학생은 활성 방만 보이고, all=1 을 보내도 마찬가지', async () => {
      const res = await student.get('/api/rooms?all=1').expect(200);
      expect(res.body.rooms.map((r) => r.name)).toEqual(['세미나실 A']);
    });

    test('관리자는 all=1 로 비활성 방까지 본다', async () => {
      const res = await admin.get('/api/rooms?all=1').expect(200);
      expect(res.body.rooms).toHaveLength(2);
    });

    test('없는 방은 404, 잘못된 ID 는 400', async () => {
      await student.get('/api/rooms/999').expect(404);
      await student.get('/api/rooms/abc').expect(400);
    });
  });

  describe('등록 (S1)', () => {
    const body = { name: '세미나실 B', location: '공학관 302호', capacity: 8 };

    test('관리자는 등록할 수 있고 새로고침(다시 조회)해도 남아 있다', async () => {
      const res = await admin.post('/api/rooms').send(body).expect(201);
      expect(res.body.room).toMatchObject({ ...body, isActive: true });

      const again = await admin.get(`/api/rooms/${res.body.room.id}`).expect(200);
      expect(again.body.room.name).toBe('세미나실 B');
    });

    test('학생이 등록하면 403, 저장되지 않는다', async () => {
      const res = await student.post('/api/rooms').send(body).expect(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(countRows(db, 'rooms')).toBe(0);
    });

    test('이름이 같으면 409', async () => {
      await admin.post('/api/rooms').send(body).expect(201);
      const res = await admin.post('/api/rooms').send(body).expect(409);
      expect(res.body.error.code).toBe('ROOM_NAME_TAKEN');
      expect(countRows(db, 'rooms')).toBe(1);
    });

    test.each([
      ['이름 누락', { capacity: 4 }],
      ['정원 0', { name: 'X', capacity: 0 }],
      ['정원 소수', { name: 'X', capacity: 2.5 }],
      ['정원 문자', { name: 'X', capacity: '많음' }],
    ])('입력 오류(%s)는 400', async (_label, bad) => {
      await admin.post('/api/rooms').send(bad).expect(400);
      expect(countRows(db, 'rooms')).toBe(0);
    });
  });

  describe('수정 (S2)', () => {
    let roomId;
    beforeEach(() => {
      roomId = createRoom(db, { name: '세미나실 A', capacity: 6 });
    });

    test('관리자는 일부 항목만 수정할 수 있다', async () => {
      const res = await admin.patch(`/api/rooms/${roomId}`).send({ location: '공학관 305호' }).expect(200);
      expect(res.body.room).toMatchObject({ name: '세미나실 A', location: '공학관 305호', capacity: 6 });
    });

    test('학생이 수정하면 403, 기존 값 유지', async () => {
      await student.patch(`/api/rooms/${roomId}`).send({ name: '내 방' }).expect(403);
      expect(db.prepare('SELECT name FROM rooms WHERE id = ?').get(roomId).name).toBe('세미나실 A');
    });

    test('다른 방과 같은 이름으로 바꾸면 409', async () => {
      createRoom(db, { name: '세미나실 B' });
      const res = await admin.patch(`/api/rooms/${roomId}`).send({ name: '세미나실 B' }).expect(409);
      expect(res.body.error.code).toBe('ROOM_NAME_TAKEN');
    });

    test('수정할 항목이 없으면 400', async () => {
      await admin.patch(`/api/rooms/${roomId}`).send({}).expect(400);
    });

    test('진행 중 예약 인원보다 정원을 줄이면 409', async () => {
      createReservation(db, {
        userId: studentId, roomId, startAt: dayAt(1, '10:00'), endAt: dayAt(1, '12:00'), headcount: 5,
      });
      const res = await admin.patch(`/api/rooms/${roomId}`).send({ capacity: 4 }).expect(409);
      expect(res.body.error.code).toBe('CAPACITY_BELOW_RESERVATION');

      // 예약 인원 이상으로 줄이는 것은 허용
      await admin.patch(`/api/rooms/${roomId}`).send({ capacity: 5 }).expect(200);
    });
  });
});
