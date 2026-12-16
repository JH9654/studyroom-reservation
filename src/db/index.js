// SQLite 연결을 연다.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

/**
 * @param {string} dbPath DB 파일 경로. 테스트에서는 ':memory:' 사용
 */
function openDb(dbPath) {
  const inMemory = dbPath === ':memory:';
  if (!inMemory) {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }

  const db = new Database(dbPath);
  // SQLite는 기본적으로 외래키 검사를 하지 않으므로 직접 켠다.
  db.pragma('foreign_keys = ON');
  // 다른 연결이 쓰는 중이면 바로 실패하지 않고 최대 5초 기다린다.
  db.pragma('busy_timeout = 5000');
  if (!inMemory) {
    // 읽기와 쓰기가 서로 막지 않도록 WAL 모드 사용
    db.pragma('journal_mode = WAL');
  }
  return db;
}

module.exports = { openDb };
