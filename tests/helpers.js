// 테스트 공통 도구: 테스트마다 새 메모리 DB로 앱을 만들어 서로 영향을 주지 않게 한다.
const bcrypt = require('bcrypt');
const request = require('supertest');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');
const { createApp } = require('../src/app');

const DEFAULT_PASSWORD = 'password123';

function createTestContext() {
  const db = openDb(':memory:');
  migrate(db);
  const app = createApp({ db });
  return { db, app };
}

/** 사용자를 DB에 직접 만든다 (관리자 계정 준비용). */
function createUser(db, { email, name = '테스트', role = 'STUDENT', password = DEFAULT_PASSWORD }) {
  const hash = bcrypt.hashSync(password, 4);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)')
    .run(email, hash, name, role);
  return { id: Number(lastInsertRowid), email, name, role };
}

/** 로그인한 상태의 요청 도구(쿠키 유지)를 돌려준다. */
async function loginAs(app, email, password = DEFAULT_PASSWORD) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

module.exports = { createTestContext, createUser, loginAs, DEFAULT_PASSWORD };
