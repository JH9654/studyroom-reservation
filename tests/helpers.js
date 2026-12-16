// 테스트 공통 도구: 테스트마다 새 메모리 DB로 앱을 만들어 서로 영향을 주지 않게 한다.
const bcrypt = require('bcrypt');
const request = require('supertest');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');
const { createApp } = require('../src/app');
const { nowKst, addMinutes } = require('../src/utils/time');

const DEFAULT_PASSWORD = 'password123';

function createTestContext() {
  const db = openDb(':memory:');
  migrate(db);
  const app = createApp({ db });
  return { db, app };
}

/** 사용자를 DB에 직접 만든다 (관리자 계정 준비용). */
function createUser(db, { email, name = '테스트', role = 'STUDENT', password = DEFAULT_PASSWORD }) {
  const hash = bcrypt.hashSync(password, 4);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)')
    .run(email, hash, name, role);
  return { id: Number(lastInsertRowid), email, name, role };
}

/** 스터디룸을 DB에 직접 만든다. */
function createRoom(db, { name = '세미나실', location = '공학관', capacity = 6, isActive = true } = {}) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO rooms (name, location, capacity, is_active) VALUES (?, ?, ?, ?)')
    .run(name, location, capacity, isActive ? 1 : 0);
  return Number(lastInsertRowid);
}

/** 예약을 DB에 직접 만든다 (원하는 상태로 준비할 때 사용). */
function createReservation(
  db,
  { userId, roomId, startAt, endAt, status = 'PENDING', headcount = 2, purpose = '스터디' },
) {
  const { lastInsertRowid } = db
    .prepare(`
      INSERT INTO reservations (user_id, room_id, start_at, end_at, purpose, headcount, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(userId, roomId, startAt, endAt, purpose, headcount, status);
  return Number(lastInsertRowid);
}

/** 오늘(KST)로부터 days 일 뒤의 'YYYY-MM-DDTHH:mm' (음수면 과거) */
function dayAt(days, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const today = `${nowKst().slice(0, 10)}T00:00`;
  return addMinutes(today, days * 24 * 60 + h * 60 + m);
}

const getStatus = (db, id) => db.prepare('SELECT status FROM reservations WHERE id = ?').get(id).status;
const countRows = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

/** 로그인한 상태의 요청 도구(쿠키 유지)를 돌려준다. */
async function loginAs(app, email, password = DEFAULT_PASSWORD) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

module.exports = {
  createTestContext,
  createUser,
  createRoom,
  createReservation,
  dayAt,
  getStatus,
  countRows,
  loginAs,
  DEFAULT_PASSWORD,
};
