-- 예약 상태 변경 이력: 누가 언제 어떤 상태로 바꿨는지 기록
CREATE TABLE reservation_logs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES reservations (id),
  from_status    TEXT,                                -- 최초 신청이면 NULL
  to_status      TEXT    NOT NULL,
  actor_id       INTEGER NOT NULL REFERENCES users (id),
  memo           TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
