// 예약 승인 규칙 R2 와 승인 트랜잭션 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, getStatus, countRows, loginAs,
} = require('./helpers');

describe('POST /api/reservations/:id/approve (R2)', () => {
  let db;
  let app;
  let admin;
  let kimId;
  let leeId;
  let roomId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com' }).id;
    leeId = createUser(db, { email: 'lee@example.com' }).id;
    admin = await loginAs(app, 'admin@example.com');
    roomId = createRoom(db);
  });

  const reserve = (userId, start, end, status = 'PENDING', room = roomId) =>
    createReservation(db, { userId, roomId: room, status, startAt: dayAt(1, start), endAt: dayAt(1, end) });

  test('정상 승인: 승인 대기 → 승인됨, 이력 기록', async () => {
    const id = reserve(kimId, '10:00', '12:00');
    const res = await admin.post(`/api/reservations/${id}/approve`).expect(200);
    expect(res.body.reservation.status).toBe('APPROVED');
    expect(res.body.autoRejectedIds).toEqual([]);

    const log = db.prepare('SELECT * FROM reservation_logs WHERE reservation_id = ?').get(id);
    expect(log).toMatchObject({ from_status: 'PENDING', to_status: 'APPROVED' });
  });

  test('겹치는 다른 대기 신청은 자동 거절되고, 겹치지 않는 신청과 다른 방 신청은 그대로', async () => {
    const target = reserve(kimId, '10:00', '12:00');
    const overlap = reserve(leeId, '11:00', '13:00');
    const touching = reserve(leeId, '12:00', '13:00'); // 맞닿기만 함
    const otherRoom = reserve(leeId, '10:00', '12:00', 'PENDING', createRoom(db, { name: 'B' }));

    const res = await admin.post(`/api/reservations/${target}/approve`).expect(200);

    expect(res.body.autoRejectedIds).toEqual([overlap]);
    expect(getStatus(db, overlap)).toBe('REJECTED');
    expect(getStatus(db, touching)).toBe('PENDING');
    expect(getStatus(db, otherRoom)).toBe('PENDING');

    const reason = db.prepare('SELECT reject_reason FROM reservations WHERE id = ?').get(overlap).reject_reason;
    expect(reason).toContain('자동 거절');
  });

  test('학생은 승인할 수 없다 (403), 상태 유지', async () => {
    const id = reserve(kimId, '10:00', '12:00');
    const kim = await loginAs(app, 'kim@example.com');
    const res = await kim.post(`/api/reservations/${id}/approve`).expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(getStatus(db, id)).toBe('PENDING');
  });

  test('이미 승인된 예약과 겹치면 승인할 수 없다 (409)', async () => {
    reserve(leeId, '11:00', '13:00', 'APPROVED');
    // 직접 DB에 넣은 경우처럼, 신청 단계 검사를 거치지 않은 겹치는 신청
    const id = reserve(kimId, '10:00', '12:00');
    const res = await admin.post(`/api/reservations/${id}/approve`).expect(409);
    expect(res.body.error.code).toBe('ROOM_TIME_TAKEN');
    expect(getStatus(db, id)).toBe('PENDING');
  });

  test.each(['APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED'])('%s 상태는 승인할 수 없다 (409)', async (status) => {
    const id = reserve(kimId, '10:00', '12:00', status);
    const res = await admin.post(`/api/reservations/${id}/approve`).expect(409);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  test('시작 시각이 지난 신청은 승인할 수 없다 (409)', async () => {
    const id = createReservation(db, {
      userId: kimId, roomId, startAt: dayAt(-1, '10:00'), endAt: dayAt(-1, '12:00'),
    });
    const res = await admin.post(`/api/reservations/${id}/approve`).expect(409);
    expect(res.body.error.code).toBe('ALREADY_STARTED');
  });

  test('비활성화된 방의 신청은 승인할 수 없다 (409)', async () => {
    const id = reserve(kimId, '10:00', '12:00');
    db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(roomId);
    const res = await admin.post(`/api/reservations/${id}/approve`).expect(409);
    expect(res.body.error.code).toBe('ROOM_INACTIVE');
  });

  test('중복 요청: 승인을 두 번 보내면 두 번째는 409, 이력은 1건', async () => {
    const id = reserve(kimId, '10:00', '12:00');
    await admin.post(`/api/reservations/${id}/approve`).expect(200);
    await admin.post(`/api/reservations/${id}/approve`).expect(409);
    expect(countRows(db, 'reservation_logs')).toBe(1);
  });

  test('처리 도중 오류: 자동 거절 중 실패하면 승인까지 모두 되돌린다 (트랜잭션)', async () => {
    const target = reserve(kimId, '10:00', '12:00');
    const overlap = reserve(leeId, '11:00', '13:00');
    // 자동 거절(REJECTED 로 변경) 단계에서 강제로 실패시킨다.
    db.exec(`
      CREATE TRIGGER fail_auto_reject BEFORE UPDATE OF status ON reservations
      WHEN NEW.status = 'REJECTED'
      BEGIN SELECT RAISE(ABORT, 'forced failure'); END;
    `);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await admin.post(`/api/reservations/${target}/approve`).expect(500);
    spy.mockRestore();

    // 먼저 처리된 승인도 취소되어 두 신청 모두 원래 상태
    expect(getStatus(db, target)).toBe('PENDING');
    expect(getStatus(db, overlap)).toBe('PENDING');
    expect(countRows(db, 'reservation_logs')).toBe(0);
  });
});
