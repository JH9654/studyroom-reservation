// 예약 상태 변경: 취소(R4), 승인(R2), 거절(R3), 이용 완료(R5)
// 모든 변경은 "상태 변경 + 이력 기록"을 한 트랜잭션으로 처리한다.
const { conflict } = require('../errors');
const { nowKst } = require('../utils/time');
const { assertTransition } = require('../domain/reservation-rules');
const { addReservationLog } = require('./reservation-log');
const {
  toReservation, getReservationRow, assertOwner, findRoomOverlap,
} = require('./reservation-service');

/**
 * 조건부 상태 변경: "지금 상태가 from 일 때만" 바꾼다.
 * 같은 요청이 두 번 들어와 두 번째가 이미 바뀐 상태를 만나면 0건이 바뀌므로 거절한다.
 */
function changeStatus(db, { id, from, to, actorId, memo = null, rejectReason = null }) {
  const { changes } = db
    .prepare(`
      UPDATE reservations
      SET status = ?, reject_reason = COALESCE(?, reject_reason), updated_at = datetime('now')
      WHERE id = ? AND status = ?
    `)
    .run(to, rejectReason, id, from);
  if (changes !== 1) {
    throw conflict('INVALID_STATE_TRANSITION', '예약 상태가 이미 변경되었습니다. 새로고침 후 다시 시도해주세요.');
  }
  addReservationLog(db, { reservationId: id, from, to, actorId, memo });
}

/** 트랜잭션 실행 후 최신 예약 정보를 돌려준다. */
function runAndReload(db, id, work) {
  const extra = db.transaction(work).immediate();
  return { reservation: toReservation(getReservationRow(db, id)), ...(extra || {}) };
}

/** R4: 본인만, 승인 대기·승인 상태에서, 시작 시각 전까지 취소 가능 */
function cancelReservation(db, id, user) {
  return runAndReload(db, id, () => {
    const row = getReservationRow(db, id);
    assertOwner(row, user); // 권한
    const to = assertTransition('cancel', row.status); // 상태
    if (row.start_at <= nowKst()) {
      // 조건
      throw conflict('ALREADY_STARTED', '이미 시작된 예약은 취소할 수 없습니다.');
    }
    changeStatus(db, { id, from: row.status, to, actorId: user.id });
  });
}

/**
 * R2: 관리자 승인.
 * 1) 해당 예약 PENDING → APPROVED
 * 2) 같은 방·겹치는 시간의 다른 PENDING 신청을 자동 거절
 * 3) 모든 변경을 이력에 기록
 * 셋 중 하나라도 실패하면 전부 되돌린다.
 */
function approveReservation(db, id, admin) {
  return runAndReload(db, id, () => {
    const row = getReservationRow(db, id);
    const to = assertTransition('approve', row.status);
    if (row.start_at <= nowKst()) {
      throw conflict('ALREADY_STARTED', '시작 시각이 지난 신청은 승인할 수 없습니다.');
    }
    if (row.room_active !== 1) {
      throw conflict('ROOM_INACTIVE', '비활성화된 스터디룸의 예약은 승인할 수 없습니다.');
    }
    const range = { roomId: row.room_id, startAt: row.start_at, endAt: row.end_at, excludeId: id };
    if (findRoomOverlap(db, { ...range, statuses: ['APPROVED'] })) {
      throw conflict('ROOM_TIME_TAKEN', '같은 시간에 이미 승인된 예약이 있어 승인할 수 없습니다.');
    }

    changeStatus(db, { id, from: 'PENDING', to, actorId: admin.id });

    // 겹치는 다른 대기 신청 자동 거절
    const reason = '같은 시간에 다른 예약이 승인되어 자동 거절되었습니다.';
    const others = db
      .prepare(`
        SELECT id FROM reservations
        WHERE room_id = ? AND id <> ? AND status = 'PENDING' AND start_at < ? AND end_at > ?
      `)
      .all(row.room_id, id, row.end_at, row.start_at);
    for (const other of others) {
      changeStatus(db, {
        id: other.id, from: 'PENDING', to: 'REJECTED', actorId: admin.id, memo: reason, rejectReason: reason,
      });
    }
    return { autoRejectedIds: others.map((o) => o.id) };
  });
}

/** R3: 관리자 거절 (사유 필수) */
function rejectReservation(db, id, admin, reason) {
  return runAndReload(db, id, () => {
    const row = getReservationRow(db, id);
    const to = assertTransition('reject', row.status);
    changeStatus(db, { id, from: row.status, to, actorId: admin.id, memo: reason, rejectReason: reason });
  });
}

/** R5: 승인된 예약의 시작 시각이 지난 뒤 관리자가 이용 완료 처리 */
function completeReservation(db, id, admin) {
  return runAndReload(db, id, () => {
    const row = getReservationRow(db, id);
    const to = assertTransition('complete', row.status);
    if (row.start_at > nowKst()) {
      throw conflict('NOT_STARTED_YET', '아직 시작되지 않은 예약은 이용 완료 처리할 수 없습니다.');
    }
    changeStatus(db, { id, from: row.status, to, actorId: admin.id });
  });
}

module.exports = {
  cancelReservation,
  approveReservation,
  rejectReservation,
  completeReservation,
};
