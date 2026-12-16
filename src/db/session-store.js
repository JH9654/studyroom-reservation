// express-session 용 SQLite 세션 저장소.
// 기본 MemoryStore 는 서버를 재시작하면 모든 로그인이 풀리고, 운영용이 아니라는 경고가 나온다.
const session = require('express-session');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

class SqliteSessionStore extends session.Store {
  constructor(db, { ttlMs = ONE_DAY_MS } = {}) {
    super();
    this.db = db;
    this.ttlMs = ttlMs;
    this.stmt = {
      get: db.prepare('SELECT data, expires_at FROM sessions WHERE sid = ?'),
      upsert: db.prepare(`
        INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?)
        ON CONFLICT (sid) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at
      `),
      touch: db.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?'),
      destroy: db.prepare('DELETE FROM sessions WHERE sid = ?'),
      clearExpired: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    };
  }

  expiresAt(sess) {
    const expires = sess && sess.cookie && sess.cookie.expires;
    return expires ? new Date(expires).getTime() : Date.now() + this.ttlMs;
  }

  get(sid, cb) {
    try {
      const row = this.stmt.get.get(sid);
      if (!row) return cb(null, null);
      if (row.expires_at <= Date.now()) {
        this.stmt.destroy.run(sid);
        return cb(null, null);
      }
      return cb(null, JSON.parse(row.data));
    } catch (err) {
      return cb(err);
    }
  }

  set(sid, sess, cb = () => {}) {
    try {
      this.stmt.upsert.run(sid, JSON.stringify(sess), this.expiresAt(sess));
      cb(null);
    } catch (err) {
      cb(err);
    }
  }

  touch(sid, sess, cb = () => {}) {
    try {
      this.stmt.touch.run(this.expiresAt(sess), sid);
      cb(null);
    } catch (err) {
      cb(err);
    }
  }

  destroy(sid, cb = () => {}) {
    try {
      this.stmt.destroy.run(sid);
      cb(null);
    } catch (err) {
      cb(err);
    }
  }

  /** 만료된 세션 정리. 지운 개수를 돌려준다. */
  clearExpired() {
    return this.stmt.clearExpired.run(Date.now()).changes;
  }
}

module.exports = { SqliteSessionStore, ONE_DAY_MS };
