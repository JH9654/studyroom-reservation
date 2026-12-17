// SQLite DB 백업: 서버가 실행 중이어도 일관된 복사본을 만든다 (better-sqlite3 backup API).
// 사용법: npm run db:backup   → data/backups/app-YYYYMMDD-HHmmss.db
// 오래된 백업은 최근 KEEP 개만 남기고 지운다.
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const { openDb } = require('../src/db');
const { toKstString } = require('../src/utils/time');

const KEEP = Number(process.env.BACKUP_KEEP) || 7;

async function main() {
  if (!fs.existsSync(config.dbPath)) {
    console.log(`[db:backup] ${config.dbPath} 가 아직 없어 백업을 건너뜁니다.`);
    return;
  }

  const dir = path.join(path.dirname(config.dbPath), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = toKstString(new Date()).replace(/[-:]/g, '').replace('T', '-');
  const seconds = String(new Date().getSeconds()).padStart(2, '0');
  const dest = path.join(dir, `app-${stamp}${seconds}.db`);

  const db = openDb(config.dbPath);
  await db.backup(dest);
  db.close();
  console.log(`[db:backup] ${dest} (${Math.round(fs.statSync(dest).size / 1024)} KB)`);

  // 이름에 시각이 들어 있어 이름순 정렬 = 시간순 정렬
  const old = fs.readdirSync(dir).filter((f) => /^app-\d{8}-\d{6}\.db$/.test(f)).sort().slice(0, -KEEP);
  for (const file of old) fs.unlinkSync(path.join(dir, file));
  if (old.length) console.log(`[db:backup] 오래된 백업 ${old.length}개 삭제 (최근 ${KEEP}개 유지)`);
}

main().catch((err) => {
  console.error('[db:backup] 실패:', err.message);
  process.exit(1);
});
