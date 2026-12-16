// 날짜별 예약 현황 조회 검증
const {
  createTestContext, createUser, createRoom, createReservation, dayAt, loginAs,
} = require('./helpers');

describe('GET /api/rooms/:id/schedule', () => {
  let db;
  let app;
  let kim;
  let kimId;
  let leeId;
  let roomId;
  let date;

  beforeEach(async () => {
    ({ db, app } = createTestContext());
    createUser(db, { email: 'admin@example.com', role: 'ADMIN' });
    kimId = createUser(db, { email: 'kim@example.com', name: '김학생' }).id;
    leeId = createUser(db, { email: 'lee@example.com', name: '이학생' }).id;
    kim = await loginAs(app, 'kim@example.com');
    roomId = createRoom(db);
    date = dayAt(1, '00:00').slice(0, 10);

    const add = (userId, start, end, status) =>
      createReservation(db, { userId, roomId, startAt: dayAt(1, start), endAt: dayAt(1, end), status });
    add(kimId, '09:00', '10:00', 'APPROVED');
    add(leeId, '13:00', '15:00', 'PENDING');
    add(leeId, '16:00', '17:00', 'CANCELLED'); // 취소된 예약은 현황에 나오지 않음
    createReservation(db, {
      userId: leeId, roomId, startAt: dayAt(2, '10:00'), endAt: dayAt(2, '11:00'), // 다른 날짜
    });
  });

  test('해당 날짜의 대기·승인 예약만 시간순으로 보여준다', async () => {
    const res = await kim.get(`/api/rooms/${roomId}/schedule?date=${date}`).expect(200);
    expect(res.body.schedule.map((s) => [s.startAt.slice(11), s.status])).toEqual([
      ['09:00', 'APPROVED'],
      ['13:00', 'PENDING'],
    ]);
  });

  test('학생에게는 내 예약 여부만 보이고 다른 사람 이름은 숨긴다', async () => {
    const res = await kim.get(`/api/rooms/${roomId}/schedule?date=${date}`).expect(200);
    expect(res.body.schedule.map((s) => s.mine)).toEqual([true, false]);
    expect(res.body.schedule.every((s) => s.userName === undefined)).toBe(true);
  });

  test('관리자에게는 신청자 이름이 보인다', async () => {
    const admin = await loginAs(app, 'admin@example.com');
    const res = await admin.get(`/api/rooms/${roomId}/schedule?date=${date}`).expect(200);
    expect(res.body.schedule.map((s) => s.userName)).toEqual(['김학생', '이학생']);
  });

  test.each(['', '2026-13-01', '2026-02-30', '20261220'])('잘못된 날짜(%s)는 400', async (bad) => {
    await kim.get(`/api/rooms/${roomId}/schedule?date=${bad}`).expect(400);
  });
});
