// 예약 신청·조회·수정 (학생 쪽 기능, 규칙 R1, R6)
const { conflict, forbidden, notFound } = require('../errors');
const { nowKst } = require('../utils/time');
const { assertTransition, validateTimeRange, STATUS_LABEL } = require('../domain/reservation-rules');
const { addReservationLog, listReservationLogs } = require('./reservation-log');

const SELECT_RESERVATION = `
  SELECT r.*, rm.name AS room_name, rm.capacity AS room_capacity, rm.is_active AS room_active,
         u.name AS user_name, u.email AS user_email
  FROM reservations r
  JOIN rooms rm ON rm.id = r.room_id
  JOIN users u ON u.id = r.user_id
`;

function toReservation(row) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    roomId: row.room_id,
    roomName: row.room_name,
    startAt: row.start_at,
    endAt: row.end_at,
    purpose: row.purpose,
    headcount: row.headcount,
    status: row.status,
    statusLabel: STATUS_LABEL[row.status],
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getReservationRow(db, id) {
  const row = db.prepare(`${SELECT_RESERVATION} WHERE r.id = ?`).get(id);
  if (!row) throw notFound('RESERVATION_NOT_FOUND', '예약을 찾을 수 없습니다.');
  return row;
}

/** 본인 예약인지 확인 (관리자도 다른 사람 예약을 대신 취소·수정할 수는 없다) */
function assertOwner(row, user) {
  if (row.user_id !== user.id) {
    throw forbidden('NOT_OWNER', '본인의 예약만 변경할 수 있습니다.');
  }
}

/** 같은 방에서 시간이 겹치는 예약 하나 (statuses 상태 중에서) */
function findRoomOverlap(db, { roomId, startAt, endAt, statuses, excludeId = 0 }) {
  const marks = statuses.map(() => '?').join(', ');
  return db
    .prepare(`
      SELECT * FROM reservations
      WHERE room_id = ? AND id <> ? AND status IN (${marks})
        AND start_at < ? AND end_at > ?
      LIMIT 1
    `)
    .get(roomId, excludeId, ...statuses, endAt, startAt);
}

/**
 * R1: 예약 신청.
 * 검사 → 저장 → 이력 기록을 한 트랜잭션으로 처리한다.
 * IMMEDIATE 트랜잭션으로 시작해, 검사하는 동안 다른 쓰기가 끼어들지 못하게 한다.
 */
function createReservation(db, user, { roomId, startAt, endAt, purpose, headcount }) {
  // R1-2 ~ R1-4: 시간 규칙
  validateTimeRange(startAt, endAt, nowKst());

  const run = db.transaction(() => {
    // R1-5: 방 상태와 정원
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
    if (!room) throw notFound('ROOM_NOT_FOUND', '스터디룸을 찾을 수 없습니다.');
    if (room.is_active !== 1) throw conflict('ROOM_INACTIVE', '현재 예약을 받지 않는 스터디룸입니다.');
    if (headcount > room.capacity) {
      throw conflict('OVER_CAPACITY', `이 스터디룸의 정원은 ${room.capacity}명입니다.`);
    }

    // R1-6: 같은 방에 이미 승인된 예약과 겹치면 신청 불가
    if (findRoomOverlap(db, { roomId, startAt, endAt, statuses: ['APPROVED'] })) {
      throw conflict('ROOM_TIME_TAKEN', '해당 시간에 이미 승인된 예약이 있습니다.');
    }

    // R1-7: 본인이 같은 시간대(방과 상관없이)에 진행 중인 예약이 있으면 중복 신청
    const mine = db
      .prepare(`
        SELECT 1 FROM reservations
        WHERE user_id = ? AND status IN ('PENDING', 'APPROVED') AND start_at < ? AND end_at > ?
      `)
      .get(user.id, endAt, startAt);
    if (mine) {
      throw conflict('DUPLICATE_RESERVATION', '같은 시간대에 이미 신청한 예약이 있습니다.');
    }

    const { lastInsertRowid } = db
      .prepare(`
        INSERT INTO reservations (user_id, room_id, start_at, end_at, purpose, headcount)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(user.id, roomId, startAt, endAt, purpose, headcount);
    addReservationLog(db, { reservationId: lastInsertRowid, to: 'PENDING', actorId: user.id });
    return lastInsertRowid;
  });

  try {
    return toReservation(getReservationRow(db, run.immediate()));
  } catch (err) {
    // 마지막 안전장치: DB 유니크 인덱스가 같은 신청의 동시 저장을 막은 경우
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw conflict('DUPLICATE_RESERVATION', '같은 시간대에 이미 신청한 예약이 있습니다.');
    }
    throw err;
  }
}

function listMyReservations(db, userId, { status } = {}) {
  const params = [userId];
  let where = 'WHERE r.user_id = ?';
  if (status) {
    where += ' AND r.status = ?';
    params.push(status);
  }
  return db.prepare(`${SELECT_RESERVATION} ${where} ORDER BY r.start_at DESC`).all(...params).map(toReservation);
}

/** 관리자용 전체 목록. 승인 대기 목록은 빨리 처리해야 하므로 시작이 가까운 순서. */
function listAllReservations(db, { status, roomId } = {}) {
  const conds = [];
  const params = [];
  if (status) {
    conds.push('r.status = ?');
    params.push(status);
  }
  if (roomId) {
    conds.push('r.room_id = ?');
    params.push(roomId);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const order = status === 'PENDING' ? 'r.start_at ASC' : 'r.start_at DESC';
  return db.prepare(`${SELECT_RESERVATION} ${where} ORDER BY ${order}`).all(...params).map(toReservation);
}

/** 상세 + 상태 이력. 본인 또는 관리자만 볼 수 있다. */
function getReservationDetail(db, id, viewer) {
  const row = getReservationRow(db, id);
  if (viewer.role !== 'ADMIN' && row.user_id !== viewer.id) {
    throw forbidden('NOT_OWNER', '본인의 예약만 볼 수 있습니다.');
  }
  return { reservation: toReservation(row), logs: listReservationLogs(db, id) };
}

/** R6: 승인 대기 중인 본인 예약의 목적·인원만 수정 */
function updateReservation(db, id, user, { purpose, headcount }) {
  const run = db.transaction(() => {
    const row = getReservationRow(db, id);
    assertOwner(row, user);
    assertTransition('update', row.status);
    if (headcount !== undefined && headcount > row.room_capacity) {
      throw conflict('OVER_CAPACITY', `이 스터디룸의 정원은 ${row.room_capacity}명입니다.`);
    }
    db.prepare(`
      UPDATE reservations
      SET purpose = COALESCE(?, purpose), headcount = COALESCE(?, headcount), updated_at = datetime('now')
      WHERE id = ?
    `).run(purpose ?? null, headcount ?? null, id);
  });
  run.immediate();
  return toReservation(getReservationRow(db, id));
}

module.exports = {
  SELECT_RESERVATION,
  toReservation,
  getReservationRow,
  assertOwner,
  findRoomOverlap,
  createReservation,
  listMyReservations,
  listAllReservations,
  getReservationDetail,
  updateReservation,
};
