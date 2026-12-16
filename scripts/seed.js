// 시연·채점용 예시 데이터를 넣는다. 기존 데이터는 모두 지우고 다시 만든다.
// 사용법: npm run db:seed
// 테스트 계정 비밀번호는 저장소에 넣지 않고 .env 의 SEED_* 값으로 받는다.
const bcrypt = require('bcrypt');
const config = require('../src/config');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');
const { nowKst, addMinutes } = require('../src/utils/time');

const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const studentPassword = process.env.SEED_STUDENT_PASSWORD;
if (!adminPassword || !studentPassword || adminPassword.length < 8 || studentPassword.length < 8) {
  console.error('[db:seed] .env 에 SEED_ADMIN_PASSWORD, SEED_STUDENT_PASSWORD 를 8자 이상으로 설정하세요.');
  process.exit(1);
}

const db = openDb(config.dbPath);
migrate(db);

// 날짜 계산: 오늘 0시(KST) 기준으로 하루 단위 이동
const today = `${nowKst().slice(0, 10)}T00:00`;
const day = (offset, hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return addMinutes(today, offset * 24 * 60 + h * 60 + m);
};

const seed = db.transaction(() => {
  // 참조하는 쪽부터 지운다.
  db.exec(`
    DELETE FROM reservation_logs;
    DELETE FROM reservations;
    DELETE FROM rooms;
    DELETE FROM users;
    DELETE FROM sqlite_sequence WHERE name IN ('reservation_logs', 'reservations', 'rooms', 'users');
  `);

  const insertUser = db.prepare(
    'INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)',
  );
  const adminHash = bcrypt.hashSync(adminPassword, 10);
  const studentHash = bcrypt.hashSync(studentPassword, 10);
  const admin = insertUser.run('admin@example.com', adminHash, '학과 조교', 'ADMIN').lastInsertRowid;
  const s1 = insertUser.run('student1@example.com', studentHash, '김학생', 'STUDENT').lastInsertRowid;
  const s2 = insertUser.run('student2@example.com', studentHash, '이학생', 'STUDENT').lastInsertRowid;

  const insertRoom = db.prepare(
    'INSERT INTO rooms (name, location, capacity, is_active) VALUES (?, ?, ?, ?)',
  );
  const roomA = insertRoom.run('세미나실 A', '공학관 301호', 6, 1).lastInsertRowid;
  const roomB = insertRoom.run('세미나실 B', '공학관 302호', 8, 1).lastInsertRowid;
  const roomC = insertRoom.run('그룹스터디룸 C', '도서관 2층', 4, 1).lastInsertRowid;
  insertRoom.run('회의실 D (공사 중)', '공학관 401호', 10, 0);

  const insertRes = db.prepare(`
    INSERT INTO reservations (user_id, room_id, start_at, end_at, purpose, headcount, status, reject_reason)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertLog = db.prepare(`
    INSERT INTO reservation_logs (reservation_id, from_status, to_status, actor_id, memo)
    VALUES (?, ?, ?, ?, ?)
  `);

  // [사용자, 방, 시작, 종료, 목적, 인원, 상태 변경 순서]
  const samples = [
    [s1, roomA, day(1, '10:00'), day(1, '12:00'), '알고리즘 스터디', 4, ['PENDING', 'APPROVED']],
    [s2, roomA, day(1, '13:00'), day(1, '15:00'), '캡스톤 회의', 5, ['PENDING']],
    [s1, roomB, day(1, '14:00'), day(1, '16:00'), '웹서비스설계 팀플', 3, ['PENDING']],
    [s2, roomC, day(2, '09:00'), day(2, '10:00'), '토익 스터디', 2, ['PENDING', 'CANCELLED']],
    [s1, roomB, day(-1, '10:00'), day(-1, '12:00'), '자료구조 복습', 6, ['PENDING', 'APPROVED', 'COMPLETED']],
    [s2, roomA, day(-2, '15:00'), day(-2, '17:00'), '동아리 회의', 6, ['PENDING', 'REJECTED']],
    // 시연용: 위의 '캡스톤 회의'(13:00~15:00)와 시간이 겹치는 대기 신청 → 하나를 승인하면 다른 하나는 자동 거절
    [s1, roomA, day(1, '12:00'), day(1, '13:30'), '프로젝트 회의', 3, ['PENDING']],
    // 시연용: 이미 시작된 승인 예약 → 관리자가 '이용 완료' 처리
    [s2, roomC, day(-1, '15:00'), day(-1, '17:00'), '면접 스터디', 3, ['PENDING', 'APPROVED']],
  ];

  for (const [userId, roomId, start, end, purpose, headcount, flow] of samples) {
    const status = flow[flow.length - 1];
    const reason = status === 'REJECTED' ? '시험 기간 학과 행사로 사용 불가' : null;
    const id = insertRes.run(userId, roomId, start, end, purpose, headcount, status, reason).lastInsertRowid;

    let prev = null;
    for (const next of flow) {
      // 신청·취소는 학생 본인, 승인·거절·완료는 관리자가 한 것으로 기록
      const actor = next === 'PENDING' || next === 'CANCELLED' ? userId : admin;
      insertLog.run(id, prev, next, actor, next === 'REJECTED' ? reason : null);
      prev = next;
    }
  }
});

seed();

const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
console.log(
  `[db:seed] 완료: users ${count('users')}, rooms ${count('rooms')}, ` +
    `reservations ${count('reservations')}, logs ${count('reservation_logs')}`,
);
db.close();
