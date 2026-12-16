-- 로그인 세션 저장소. 서버를 재시작해도 로그인이 유지되도록 DB에 저장한다.
CREATE TABLE sessions (
  sid        TEXT    PRIMARY KEY,
  data       TEXT    NOT NULL,       -- 세션 내용(JSON)
  expires_at INTEGER NOT NULL        -- 만료 시각 (밀리초 타임스탬프)
);

CREATE INDEX idx_sessions_expires ON sessions (expires_at);
