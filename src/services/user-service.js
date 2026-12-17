// 회원가입·로그인 업무 로직
const bcrypt = require('bcrypt');
const config = require('../config');
const { badRequest, conflict, unauthorized } = require('../errors');

// 없는 이메일로 로그인할 때도 bcrypt 비교를 한 번 수행해,
// 응답 시간 차이로 가입 여부를 알아낼 수 없게 한다.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', config.bcryptRounds);

/** 비밀번호 해시를 뺀, 응답에 내보내도 되는 사용자 정보 */
function toPublicUser(row) {
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

function findUserById(db, id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  return row ? toPublicUser(row) : null;
}

/** 회원가입: 항상 학생(STUDENT)으로만 만든다 (U3). */
async function signup(db, { email, password, name }) {
  // U1: 이메일 중복 확인
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw conflict('EMAIL_TAKEN', '이미 가입된 이메일입니다.');
  }

  // U2: 비밀번호는 해시로만 저장
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  try {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, 'STUDENT')")
      .run(email, passwordHash, name);
    return findUserById(db, lastInsertRowid);
  } catch (err) {
    // 위 확인과 INSERT 사이에 같은 이메일 가입이 먼저 끝난 경우 (동시 요청)
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw conflict('EMAIL_TAKEN', '이미 가입된 이메일입니다.');
    }
    throw err;
  }
}

/** 로그인: 이메일과 비밀번호 중 무엇이 틀렸는지는 알려주지 않는다. */
async function login(db, { email, password }) {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  const ok = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !ok) {
    throw unauthorized('INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.');
  }
  return toPublicUser(row);
}

/**
 * 비밀번호 변경 (U4): 현재 비밀번호를 확인한 뒤 새 해시로 바꾸고,
 * 지금 쓰는 세션을 제외한 같은 사용자의 다른 로그인 세션을 모두 끊는다.
 * (비밀번호가 유출돼 바꾸는 경우, 다른 기기에 남은 로그인도 막기 위해서)
 */
async function changePassword(db, { userId, currentPassword, newPassword, keepSessionId }) {
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId);
  if (!row || !(await bcrypt.compare(currentPassword, row.password_hash))) {
    throw badRequest('WRONG_CURRENT_PASSWORD', '현재 비밀번호가 올바르지 않습니다.');
  }
  if (currentPassword === newPassword) {
    throw badRequest('SAME_PASSWORD', '새 비밀번호가 현재 비밀번호와 같습니다.');
  }

  const passwordHash = await bcrypt.hash(newPassword, config.bcryptRounds);
  db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, userId);
    db.prepare(
      "DELETE FROM sessions WHERE json_extract(data, '$.userId') = ? AND sid <> ?",
    ).run(userId, keepSessionId);
  })();
}

module.exports = { signup, login, changePassword, findUserById, toPublicUser };
