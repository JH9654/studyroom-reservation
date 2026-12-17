// 예약 신청 규칙 R1 검증
const request = require('supertest');
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, countRows, loginAs,
} = require('./helpers');

describe('POST /api/reservations (R1)', () => {
  let db;
  let app;
  let kim;
  let kimId;
  let leeId;
  let roomId;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com' }).id;
    leeId = createUser(db, { email: 'lee@example.com' }).id;
    kim = await loginAs(app, 'kim@example.com');
    roomId = createRoom(db, { name: '세미나실 A', capacity: 6 });
  });

  const body = (over = {}) => ({
    roomId,
    startAt: dayAt(1, '10:00'),
    endAt: dayAt(1, '12:00'),
    purpose: '알고리즘 스터디',
    headcount: 4,
    ...over,
  });

  test('정상 신청: 201, 승인 대기 상태로 저장되고 이력이 남는다', async () => {
    const res = await kim.post('/api/reservations').send(body()).expect(201);
    expect(res.body.reservation).toMatchObject({ status: 'PENDING', statusLabel: '승인 대기', userId: kimId });

    const mine = await kim.get('/api/reservations/me').expect(200);
    expect(mine.body.reservations).toHaveLength(1);
    expect(db.prepare('SELECT from_status, to_status FROM reservation_logs').get()).toEqual({
      from_status: null,
      to_status: 'PENDING',
    });
  });

  test('로그인하지 않으면 401', async () => {
    await request(app).post('/api/reservations').send(body()).expect(401);
  });

  test('관리자는 예약을 신청할 수 없다 (403)', async () => {
    const admin = await loginAs(app, 'admin@example.com');
    await admin.post('/api/reservations').send(body()).expect(403);
    expect(countRows(db, 'reservations')).toBe(0);
  });

  test.each([
    ['방 누락 (R1-1)', { roomId: undefined }, 400, 'VALIDATION_ERROR'],
    ['목적 누락 (R1-1)', { purpose: '' }, 400, 'VALIDATION_ERROR'],
    ['인원 0 (R1-1)', { headcount: 0 }, 400, 'VALIDATION_ERROR'],
    ['30분 단위 아님 (R1-2)', { startAt: dayAt(1, '10:10') }, 400, 'NOT_30_MIN_UNIT'],
    ['종료 < 시작 (R1-2)', { endAt: dayAt(1, '09:00') }, 400, 'INVALID_TIME_RANGE'],
    ['3시간 초과 (R1-3)', { endAt: dayAt(1, '13:30') }, 400, 'DURATION_TOO_LONG'],
    ['과거 시각 (R1-4)', { startAt: dayAt(-1, '10:00'), endAt: dayAt(-1, '11:00') }, 400, 'START_IN_PAST'],
    ['31일 뒤 (R1-8)', { startAt: dayAt(31, '10:00'), endAt: dayAt(31, '11:00') }, 400, 'TOO_FAR_AHEAD'],
    ['정원 초과 (R1-5)', { headcount: 7 }, 409, 'OVER_CAPACITY'],
    ['없는 방', { roomId: 999 }, 404, 'ROOM_NOT_FOUND'],
  ])('%s → %i %s, 저장되지 않음', async (_label, over, status, code) => {
    const res = await kim.post('/api/reservations').send(body(over)).expect(status);
    expect(res.body.error.code).toBe(code);
    expect(countRows(db, 'reservations')).toBe(0);
  });

  test('비활성화된 방은 신청할 수 없다 (R1-5)', async () => {
    const closed = createRoom(db, { name: '닫힌 방', isActive: false });
    const res = await kim.post('/api/reservations').send(body({ roomId: closed })).expect(409);
    expect(res.body.error.code).toBe('ROOM_INACTIVE');
  });

  test('같은 방에 승인된 예약과 겹치면 409 (R1-6)', async () => {
    createReservation(db, {
      userId: leeId, roomId, status: 'APPROVED', startAt: dayAt(1, '11:00'), endAt: dayAt(1, '13:00'),
    });
    const res = await kim.post('/api/reservations').send(body()).expect(409);
    expect(res.body.error.code).toBe('ROOM_TIME_TAKEN');
  });

  test('다른 사람의 대기 신청과 겹치는 것은 신청할 수 있다 (승인 때 하나만 선택)', async () => {
    createReservation(db, {
      userId: leeId, roomId, status: 'PENDING', startAt: dayAt(1, '11:00'), endAt: dayAt(1, '13:00'),
    });
    await kim.post('/api/reservations').send(body()).expect(201);
  });

  test('승인 예약과 끝·시작이 맞닿는 시간은 신청할 수 있다', async () => {
    createReservation(db, {
      userId: leeId, roomId, status: 'APPROVED', startAt: dayAt(1, '08:00'), endAt: dayAt(1, '10:00'),
    });
    await kim.post('/api/reservations').send(body()).expect(201);
  });

  test('본인이 같은 시간대에 다른 방을 이미 신청했으면 409 (R1-7)', async () => {
    const roomB = createRoom(db, { name: '세미나실 B' });
    await kim.post('/api/reservations').send(body({ roomId: roomB })).expect(201);
    const res = await kim.post('/api/reservations').send(body()).expect(409);
    expect(res.body.error.code).toBe('DUPLICATE_RESERVATION');
  });

  test('취소한 예약과 같은 시간은 다시 신청할 수 있다', async () => {
    createReservation(db, {
      userId: kimId, roomId, status: 'CANCELLED', startAt: dayAt(1, '10:00'), endAt: dayAt(1, '12:00'),
    });
    await kim.post('/api/reservations').send(body()).expect(201);
  });

  test('중복 요청: 같은 신청을 연속 두 번 보내면 하나만 저장된다', async () => {
    const [a, b] = await Promise.all([
      kim.post('/api/reservations').send(body()),
      kim.post('/api/reservations').send(body()),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(countRows(db, 'reservations')).toBe(1);
    expect(countRows(db, 'reservation_logs')).toBe(1);
  });
});
