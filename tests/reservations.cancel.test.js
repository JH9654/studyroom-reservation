// 예약 취소 규칙 R4 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, getStatus, countRows, loginAs,
} = require('./helpers');

describe('POST /api/reservations/:id/cancel (R4)', () => {
  let db;
  let app;
  let kim;
  let kimId;
  let roomId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com' }).id;
    createUser(db, { email: 'lee@example.com' });
    kim = await loginAs(app, 'kim@example.com');
    roomId = createRoom(db);
  });

  const reserve = (status, days = 1) =>
    createReservation(db, {
      userId: kimId, roomId, status, startAt: dayAt(days, '10:00'), endAt: dayAt(days, '12:00'),
    });

  test.each(['PENDING', 'APPROVED'])('본인의 %s 예약은 시작 전이면 취소할 수 있다', async (status) => {
    const id = reserve(status);
    const res = await kim.post(`/api/reservations/${id}/cancel`).expect(200);
    expect(res.body.reservation.status).toBe('CANCELLED');

    const log = db.prepare('SELECT * FROM reservation_logs WHERE reservation_id = ?').get(id);
    expect(log).toMatchObject({ from_status: status, to_status: 'CANCELLED', actor_id: kimId });
  });

  test('다른 학생의 예약은 취소할 수 없다 (403), 기존 데이터 유지', async () => {
    const id = reserve('PENDING');
    const lee = await loginAs(app, 'lee@example.com');
    const res = await lee.post(`/api/reservations/${id}/cancel`).expect(403);
    expect(res.body.error.code).toBe('NOT_OWNER');
    expect(getStatus(db, id)).toBe('PENDING');
  });

  test('관리자도 학생 예약을 대신 취소할 수 없다 (403) - 관리자는 거절을 사용', async () => {
    const id = reserve('PENDING');
    const admin = await loginAs(app, 'admin@example.com');
    await admin.post(`/api/reservations/${id}/cancel`).expect(403);
    expect(getStatus(db, id)).toBe('PENDING');
  });

  test('이미 시작된 예약은 취소할 수 없다 (409)', async () => {
    const id = createReservation(db, {
      userId: kimId, roomId, status: 'APPROVED', startAt: dayAt(0, '00:00'), endAt: dayAt(0, '00:30'),
    });
    const res = await kim.post(`/api/reservations/${id}/cancel`).expect(409);
    expect(res.body.error.code).toBe('ALREADY_STARTED');
    expect(getStatus(db, id)).toBe('APPROVED');
  });

  test.each(['REJECTED', 'CANCELLED', 'COMPLETED'])('종료 상태(%s)는 취소할 수 없다 (409)', async (status) => {
    const id = reserve(status);
    const res = await kim.post(`/api/reservations/${id}/cancel`).expect(409);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(getStatus(db, id)).toBe(status);
  });

  test('중복 요청: 취소를 두 번 보내면 두 번째는 409, 이력은 1건', async () => {
    const id = reserve('PENDING');
    await kim.post(`/api/reservations/${id}/cancel`).expect(200);
    await kim.post(`/api/reservations/${id}/cancel`).expect(409);
    expect(countRows(db, 'reservation_logs')).toBe(1);
  });

  test('없는 예약은 404', async () => {
    await kim.post('/api/reservations/999/cancel').expect(404);
  });
});
