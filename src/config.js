// 환경변수를 한곳에서 읽어 설정 객체로 제공한다.
require('dotenv').config({ quiet: true });

const config = {
  port: Number(process.env.PORT) || 3000,
  env: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret',
  dbPath: process.env.DB_PATH || './data/app.db',
  // bcrypt 해시 강도. 테스트에서는 속도를 위해 낮춘다.
  bcryptRounds: process.env.NODE_ENV === 'test' ? 4 : 10,
};

// 운영 환경에서 기본 비밀키를 쓰면 세션 위조가 가능하므로 실행을 막는다.
if (config.env === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('운영 환경에서는 SESSION_SECRET 환경변수가 필요합니다.');
}

module.exports = config;
