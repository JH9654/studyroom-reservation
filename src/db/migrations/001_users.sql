-- 회원: 학생(STUDENT)과 관리자(ADMIN)
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE,              -- U1: 이메일 중복 가입 불가
  password_hash TEXT    NOT NULL,                     -- U2: bcrypt 해시만 저장
  name          TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'STUDENT'
                CHECK (role IN ('STUDENT', 'ADMIN')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
