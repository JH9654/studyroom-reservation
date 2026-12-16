// 예약 상태 변경 이력 기록.
// 상태를 바꾸는 쪽의 트랜잭션 안에서 함께 호출해야, 상태와 이력이 항상 같이 저장된다.
function addReservationLog(db, { reservationId, from = null, to, actorId, memo = null }) {
  db.prepare(`
    INSERT INTO reservation_logs (reservation_id, from_status, to_status, actor_id, memo)
    VALUES (?, ?, ?, ?, ?)
  `).run(reservationId, from, to, actorId, memo);
}

function listReservationLogs(db, reservationId) {
  return db
    .prepare(`
      SELECT l.from_status, l.to_status, l.memo, l.created_at, u.name AS actor_name, u.role AS actor_role
      FROM reservation_logs l
      JOIN users u ON u.id = l.actor_id
      WHERE l.reservation_id = ?
      ORDER BY l.id
    `)
    .all(reservationId);
}

module.exports = { addReservationLog, listReservationLogs };
