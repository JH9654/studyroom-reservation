-- 예약: start_at / end_at 은 한국 시간 'YYYY-MM-DDTHH:mm' 문자열
CREATE TABLE reservations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users (id),
  room_id       INTEGER NOT NULL REFERENCES rooms (id),
  start_at      TEXT    NOT NULL,
  end_at        TEXT    NOT NULL,
  purpose       TEXT    NOT NULL,
  headcount     INTEGER NOT NULL CHECK (headcount >= 1),
  status        TEXT    NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
  reject_reason TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  -- 서버 검사가 빠지더라도 DB가 마지막으로 막는 최소 조건
  CHECK (start_at < end_at)
);
