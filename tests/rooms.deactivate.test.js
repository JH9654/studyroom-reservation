// 스터디룸 비활성화 (S3, S4) 와 트랜잭션 일관성 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, getStatus, countRows, loginAs,
} = require('./helpers');

describe('스터디룸 비활성화', () => {
  let db;
  let app;
  let admin;
  let student;
  let studentId;
  let roomId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    studentId = createUser(db, { email: 'kim@example.com' }).id;
    admin = await loginAs(app, 'admin@example.com');
    student = await loginAs(app, 'kim@example.com');
    roomId = createRoom(db, { name: '세미나실 A' });
  });

  const reserve = (status, days = 1) =>
    createReservation(db, {
      userId: studentId, roomId, status, startAt: dayAt(days, '10:00'), endAt: dayAt(days, '12:00'),
    });

  test('대기 중 신청은 함께 거절되고 이력이 남는다', async () => {
    const p1 = reserve('PENDING', 1);
    const p2 = reserve('PENDING', 2);

    const res = await admin.post(`/api/rooms/${roomId}/deactivate`).expect(200);
    expect(res.body.rejectedCount).toBe(2);
    expect(res.body.room.isActive).toBe(false);

    expect(getStatus(db, p1)).toBe('REJECTED');
    expect(getStatus(db, p2)).toBe('REJECTED');
    expect(countRows(db, 'reservation_logs')).toBe(2);
  });

  test('S4: 삭제가 아니라 비활성화라서 과거 예약 기록은 그대로 남는다', async () => {
    const done = reserve('COMPLETED', -1);
    await admin.post(`/api/rooms/${roomId}/deactivate`).expect(200);
    expect(getStatus(db, done)).toBe('COMPLETED');
    expect(countRows(db, 'rooms')).toBe(1);
  });

  test('앞으로 남은 승인 예약이 있으면 409, 아무것도 바뀌지 않는다', async () => {
    const pending = reserve('PENDING', 2);
    reserve('APPROVED', 1);

    const res = await admin.post(`/api/rooms/${roomId}/deactivate`).expect(409);
    expect(res.body.error.code).toBe('ROOM_HAS_APPROVED_RESERVATIONS');
    expect(getStatus(db, pending)).toBe('PENDING');
    expect(db.prepare('SELECT is_active FROM rooms WHERE id = ?').get(roomId).is_active).toBe(1);
  });

  test('비활성화된 방은 학생 목록에서 사라지고, 다시 비활성화하면 409', async () => {
    await admin.post(`/api/rooms/${roomId}/deactivate`).expect(200);
    const list = await student.get('/api/rooms').expect(200);
    expect(list.body.rooms).toHaveLength(0);

    const again = await admin.post(`/api/rooms/${roomId}/deactivate`).expect(409);
    expect(again.body.error.code).toBe('ROOM_ALREADY_INACTIVE');
  });

  test('다시 활성화할 수 있고, 활성 방을 활성화하면 409', async () => {
    await admin.post(`/api/rooms/${roomId}/deactivate`).expect(200);
    const res = await admin.post(`/api/rooms/${roomId}/activate`).expect(200);
    expect(res.body.room.isActive).toBe(true);
    await admin.post(`/api/rooms/${roomId}/activate`).expect(409);
  });

  test('학생은 비활성화할 수 없다 (403)', async () => {
    await student.post(`/api/rooms/${roomId}/deactivate`).expect(403);
    expect(db.prepare('SELECT is_active FROM rooms WHERE id = ?').get(roomId).is_active).toBe(1);
  });

  test('처리 도중 오류가 나면 예약 거절·이력까지 모두 되돌린다 (트랜잭션)', async () => {
    const p1 = reserve('PENDING', 1);
    const p2 = reserve('PENDING', 2);
    // 마지막 단계(방 상태 변경)에서 강제로 실패하도록 트리거를 건다.
    db.exec(`
      CREATE TRIGGER fail_room_update BEFORE UPDATE OF is_active ON rooms
      BEGIN SELECT RAISE(ABORT, 'forced failure'); END;
    `);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await admin.post(`/api/rooms/${roomId}/deactivate`).expect(500);
    spy.mockRestore();

    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    // 앞 단계에서 거절했던 신청도 원래대로 돌아와 있어야 한다.
    expect(getStatus(db, p1)).toBe('PENDING');
    expect(getStatus(db, p2)).toBe('PENDING');
    expect(countRows(db, 'reservation_logs')).toBe(0);
    expect(db.prepare('SELECT is_active FROM rooms WHERE id = ?').get(roomId).is_active).toBe(1);
  });
});
