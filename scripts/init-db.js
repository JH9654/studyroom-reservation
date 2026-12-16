// DB 파일을 만들고 아직 적용하지 않은 마이그레이션을 적용한다.
// 사용법: npm run db:init
const config = require('../src/config');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');

const db = openDb(config.dbPath);
const applied = migrate(db);
db.close();

if (applied.length === 0) {
  console.log(`[db:init] ${config.dbPath} 는 이미 최신 상태입니다.`);
} else {
  console.log(`[db:init] ${config.dbPath} 에 적용: ${applied.join(', ')}`);
}
