// 예약 거절 R3, 이용 완료 R5 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, getStatus, loginAs,
} = require('./helpers');

describe('거절과 이용 완료', () => {
  let db;
  let app;
  let admin;
  let kim;
  let kimId;
  let roomId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com' }).id;
    admin = await loginAs(app, 'admin@example.com');
    kim = await loginAs(app, 'kim@example.com');
    roomId = createRoom(db);
  });

  const reserve = (status, days = 1) =>
    createReservation(db, {
      userId: kimId, roomId, status, startAt: dayAt(days, '10:00'), endAt: dayAt(days, '12:00'),
    });

  describe('POST /:id/reject (R3)', () => {
    test('사유와 함께 거절하면 학생이 사유를 볼 수 있다', async () => {
      const id = reserve('PENDING');
      await admin.post(`/api/reservations/${id}/reject`).send({ reason: '학과 행사 일정' }).expect(200);

      const detail = await kim.get(`/api/reservations/${id}`).expect(200);
      expect(detail.body.reservation).toMatchObject({ status: 'REJECTED', rejectReason: '학과 행사 일정' });
      expect(detail.body.logs.at(-1)).toMatchObject({ to_status: 'REJECTED', memo: '학과 행사 일정' });
    });

    test('사유가 없으면 400, 상태 유지', async () => {
      const id = reserve('PENDING');
      await admin.post(`/api/reservations/${id}/reject`).send({ reason: '  ' }).expect(400);
      expect(getStatus(db, id)).toBe('PENDING');
    });

    test('학생은 거절할 수 없다 (403)', async () => {
      const id = reserve('PENDING');
      await kim.post(`/api/reservations/${id}/reject`).send({ reason: 'x' }).expect(403);
      expect(getStatus(db, id)).toBe('PENDING');
    });

    test('승인된 예약은 거절할 수 없다 (409)', async () => {
      const id = reserve('APPROVED');
      const res = await admin.post(`/api/reservations/${id}/reject`).send({ reason: 'x' }).expect(409);
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });
  });

  describe('POST /:id/complete (R5)', () => {
    test('시작 시각이 지난 승인 예약은 이용 완료 처리된다', async () => {
      const id = reserve('APPROVED', -1);
      const res = await admin.post(`/api/reservations/${id}/complete`).expect(200);
      expect(res.body.reservation.status).toBe('COMPLETED');
    });

    test('아직 시작하지 않은 예약은 409', async () => {
      const id = reserve('APPROVED', 1);
      const res = await admin.post(`/api/reservations/${id}/complete`).expect(409);
      expect(res.body.error.code).toBe('NOT_STARTED_YET');
      expect(getStatus(db, id)).toBe('APPROVED');
    });

    test('승인 대기 상태는 이용 완료 처리할 수 없다 (409)', async () => {
      const id = reserve('PENDING', -1);
      const res = await admin.post(`/api/reservations/${id}/complete`).expect(409);
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });

    test('학생은 이용 완료 처리할 수 없다 (403)', async () => {
      const id = reserve('APPROVED', -1);
      await kim.post(`/api/reservations/${id}/complete`).expect(403);
      expect(getStatus(db, id)).toBe('APPROVED');
    });

    test('완료된 예약은 이후 어떤 변경도 할 수 없다 (종료 상태)', async () => {
      const id = reserve('COMPLETED', -1);
      await admin.post(`/api/reservations/${id}/complete`).expect(409);
      await admin.post(`/api/reservations/${id}/reject`).send({ reason: 'x' }).expect(409);
      await kim.post(`/api/reservations/${id}/cancel`).expect(409);
      await kim.patch(`/api/reservations/${id}`).send({ purpose: '변경' }).expect(409);
      expect(getStatus(db, id)).toBe('COMPLETED');
    });
  });
});
