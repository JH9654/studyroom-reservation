-- 스터디룸: 삭제하지 않고 is_active 로 비활성화한다 (S4)
CREATE TABLE rooms (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL UNIQUE,                 -- S1: 이름 중복 불가
  location   TEXT    NOT NULL DEFAULT '',
  capacity   INTEGER NOT NULL CHECK (capacity >= 1),
  is_active  INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
