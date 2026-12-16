// 예약 조회 권한과 수정 규칙 R6 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, loginAs,
} = require('./helpers');

describe('예약 조회·수정', () => {
  let db;
  let app;
  let admin;
  let kim;
  let lee;
  let kimId;
  let leeId;
  let roomId;
  let kimPending;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com' }).id;
    leeId = createUser(db, { email: 'lee@example.com' }).id;
    admin = await loginAs(app, 'admin@example.com');
    kim = await loginAs(app, 'kim@example.com');
    lee = await loginAs(app, 'lee@example.com');
    roomId = createRoom(db, { capacity: 6 });

    kimPending = createReservation(db, {
      userId: kimId, roomId, startAt: dayAt(1, '10:00'), endAt: dayAt(1, '12:00'), headcount: 3,
    });
    createReservation(db, {
      userId: kimId, roomId, status: 'APPROVED', startAt: dayAt(2, '10:00'), endAt: dayAt(2, '12:00'),
    });
    createReservation(db, {
      userId: leeId, roomId, startAt: dayAt(1, '14:00'), endAt: dayAt(1, '16:00'),
    });
  });

  describe('목록', () => {
    test('내 예약 목록에는 내 예약만 나온다', async () => {
      const res = await kim.get('/api/reservations/me').expect(200);
      expect(res.body.reservations).toHaveLength(2);
      expect(res.body.reservations.every((r) => r.userId === kimId)).toBe(true);
    });

    test('상태로 걸러 볼 수 있고, 잘못된 상태 값은 400', async () => {
      const res = await kim.get('/api/reservations/me?status=APPROVED').expect(200);
      expect(res.body.reservations.map((r) => r.status)).toEqual(['APPROVED']);
      await kim.get('/api/reservations/me?status=DONE').expect(400);
    });

    test('전체 목록은 관리자만 볼 수 있다', async () => {
      await kim.get('/api/reservations').expect(403);
      const res = await admin.get('/api/reservations?status=PENDING').expect(200);
      expect(res.body.reservations).toHaveLength(2);
    });
  });

  describe('상세', () => {
    test('본인과 관리자는 볼 수 있고 상태 이력이 함께 온다', async () => {
      const mine = await kim.get(`/api/reservations/${kimPending}`).expect(200);
      expect(mine.body.reservation.id).toBe(kimPending);
      expect(Array.isArray(mine.body.logs)).toBe(true);
      await admin.get(`/api/reservations/${kimPending}`).expect(200);
    });

    test('다른 학생의 예약 상세는 볼 수 없다 (403)', async () => {
      const res = await lee.get(`/api/reservations/${kimPending}`).expect(403);
      expect(res.body.error.code).toBe('NOT_OWNER');
    });
  });

  describe('수정 (R6)', () => {
    test('승인 대기 중인 본인 예약의 목적·인원을 수정할 수 있다', async () => {
      const res = await kim
        .patch(`/api/reservations/${kimPending}`)
        .send({ purpose: '자료구조 스터디', headcount: 5 })
        .expect(200);
      expect(res.body.reservation).toMatchObject({ purpose: '자료구조 스터디', headcount: 5 });

      // 다시 조회해도(새로고침) 바뀐 값이 유지된다.
      const again = await kim.get(`/api/reservations/${kimPending}`).expect(200);
      expect(again.body.reservation.purpose).toBe('자료구조 스터디');
    });

    test('다른 학생은 수정할 수 없다 (403), 기존 값 유지', async () => {
      await lee.patch(`/api/reservations/${kimPending}`).send({ purpose: '해킹' }).expect(403);
      const row = db.prepare('SELECT purpose FROM reservations WHERE id = ?').get(kimPending);
      expect(row.purpose).toBe('스터디');
    });

    test('정원을 넘는 인원으로는 수정할 수 없다 (409)', async () => {
      const res = await kim.patch(`/api/reservations/${kimPending}`).send({ headcount: 7 }).expect(409);
      expect(res.body.error.code).toBe('OVER_CAPACITY');
    });

    test('수정할 항목이 없으면 400', async () => {
      await kim.patch(`/api/reservations/${kimPending}`).send({}).expect(400);
    });

    test('승인된 예약은 수정할 수 없다 (409)', async () => {
      const approved = db.prepare("SELECT id FROM reservations WHERE status = 'APPROVED'").get().id;
      const res = await kim.patch(`/api/reservations/${approved}`).send({ purpose: '변경' }).expect(409);
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });
  });
});
