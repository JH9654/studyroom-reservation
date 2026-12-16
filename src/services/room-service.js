// 스터디룸 업무 로직 (규칙 S1 ~ S4)
const { badRequest, conflict, notFound } = require('../errors');
const { nowKst, addMinutes } = require('../utils/time');
const { addReservationLog } = require('./reservation-log');

const ACTIVE_STATUSES = "('PENDING', 'APPROVED')";

function toRoom(row) {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    capacity: row.capacity,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listRooms(db, { includeInactive = false } = {}) {
  const sql = includeInactive
    ? 'SELECT * FROM rooms ORDER BY id'
    : 'SELECT * FROM rooms WHERE is_active = 1 ORDER BY id';
  return db.prepare(sql).all().map(toRoom);
}

function getRoom(db, id) {
  const row = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);
  if (!row) throw notFound('ROOM_NOT_FOUND', '스터디룸을 찾을 수 없습니다.');
  return toRoom(row);
}

function assertNameAvailable(db, name, exceptId = 0) {
  const dup = db.prepare('SELECT 1 FROM rooms WHERE name = ? AND id <> ?').get(name, exceptId);
  if (dup) throw conflict('ROOM_NAME_TAKEN', '같은 이름의 스터디룸이 이미 있습니다.');
}

/** S1: 등록 (이름 중복 불가) */
function createRoom(db, { name, location = '', capacity }) {
  assertNameAvailable(db, name);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO rooms (name, location, capacity) VALUES (?, ?, ?)')
    .run(name, location, capacity);
  return getRoom(db, lastInsertRowid);
}

/** S2: 수정 (이름 중복 불가, 진행 중 예약 인원보다 정원을 줄일 수 없음) */
function updateRoom(db, id, changes) {
  const room = getRoom(db, id);
  const next = {
    name: changes.name ?? room.name,
    location: changes.location ?? room.location,
    capacity: changes.capacity ?? room.capacity,
  };
  if (Object.values(changes).every((v) => v === undefined)) {
    throw badRequest('VALIDATION_ERROR', '수정할 항목을 하나 이상 입력해주세요.');
  }

  if (next.name !== room.name) assertNameAvailable(db, next.name, id);

  if (next.capacity < room.capacity) {
    const { maxHeadcount } = db
      .prepare(`
        SELECT MAX(headcount) AS maxHeadcount FROM reservations
        WHERE room_id = ? AND status IN ${ACTIVE_STATUSES} AND end_at > ?
      `)
      .get(id, nowKst());
    if (maxHeadcount && next.capacity < maxHeadcount) {
      throw conflict(
        'CAPACITY_BELOW_RESERVATION',
        `진행 중인 예약 인원(${maxHeadcount}명)보다 정원을 줄일 수 없습니다.`,
      );
    }
  }

  db.prepare(`
    UPDATE rooms SET name = ?, location = ?, capacity = ?, updated_at = datetime('now') WHERE id = ?
  `).run(next.name, next.location, next.capacity, id);
  return getRoom(db, id);
}

/**
 * S3: 비활성화.
 * - 앞으로 남은(종료되지 않은) 승인 예약이 있으면 거절한다.
 * - 대기 중인 신청은 모두 거절 처리한다.
 * 방 상태·예약 상태·이력을 한 트랜잭션으로 바꿔, 중간에 실패하면 모두 되돌린다.
 */
function deactivateRoom(db, id, actorId) {
  const run = db.transaction(() => {
    const room = getRoom(db, id);
    if (!room.isActive) throw conflict('ROOM_ALREADY_INACTIVE', '이미 비활성화된 스터디룸입니다.');

    const approved = db
      .prepare(`SELECT COUNT(*) AS n FROM reservations WHERE room_id = ? AND status = 'APPROVED' AND end_at > ?`)
      .get(id, nowKst()).n;
    if (approved > 0) {
      throw conflict(
        'ROOM_HAS_APPROVED_RESERVATIONS',
        `승인된 예약 ${approved}건이 남아 있어 비활성화할 수 없습니다. 먼저 예약을 정리해주세요.`,
      );
    }

    const reason = '스터디룸이 비활성화되어 자동 거절되었습니다.';
    const pending = db
      .prepare(`SELECT id FROM reservations WHERE room_id = ? AND status = 'PENDING'`)
      .all(id);
    const reject = db.prepare(`
      UPDATE reservations SET status = 'REJECTED', reject_reason = ?, updated_at = datetime('now')
      WHERE id = ?
    `);
    for (const r of pending) {
      reject.run(reason, r.id);
      addReservationLog(db, { reservationId: r.id, from: 'PENDING', to: 'REJECTED', actorId, memo: reason });
    }

    db.prepare(`UPDATE rooms SET is_active = 0, updated_at = datetime('now') WHERE id = ?`).run(id);
    return { room: getRoom(db, id), rejectedCount: pending.length };
  });
  return run();
}

/** 비활성화된 방을 다시 예약 가능하게 한다. */
function activateRoom(db, id) {
  const room = getRoom(db, id);
  if (room.isActive) throw conflict('ROOM_ALREADY_ACTIVE', '이미 활성화된 스터디룸입니다.');
  db.prepare(`UPDATE rooms SET is_active = 1, updated_at = datetime('now') WHERE id = ?`).run(id);
  return getRoom(db, id);
}

/**
 * 하루 동안의 예약 현황 (대기·승인만).
 * 다른 학생의 이름·목적은 보여주지 않고, 내 예약인지만 표시한다.
 */
function getRoomSchedule(db, roomId, date, viewer) {
  getRoom(db, roomId);
  const dayStart = `${date}T00:00`;
  const dayEnd = addMinutes(dayStart, 24 * 60);
  const rows = db
    .prepare(`
      SELECT r.id, r.user_id, r.start_at, r.end_at, r.status, u.name AS user_name
      FROM reservations r JOIN users u ON u.id = r.user_id
      WHERE r.room_id = ? AND r.status IN ${ACTIVE_STATUSES}
        AND r.start_at < ? AND r.end_at > ?
      ORDER BY r.start_at
    `)
    .all(roomId, dayEnd, dayStart);

  const isAdmin = viewer.role === 'ADMIN';
  return rows.map((r) => ({
    id: r.id,
    startAt: r.start_at,
    endAt: r.end_at,
    status: r.status,
    mine: r.user_id === viewer.id,
    ...(isAdmin ? { userName: r.user_name } : {}),
  }));
}

module.exports = {
  listRooms,
  getRoom,
  createRoom,
  updateRoom,
  deactivateRoom,
  activateRoom,
  getRoomSchedule,
};
