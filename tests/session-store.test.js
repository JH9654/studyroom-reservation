// SQLite 세션 저장소 단위 테스트
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');
const { SqliteSessionStore } = require('../src/db/session-store');

// 콜백 방식 함수를 await 로 쓰기 위한 도우미
const call = (store, method, ...args) =>
  new Promise((resolve, reject) => {
    store[method](...args, (err, value) => (err ? reject(err) : resolve(value)));
  });

describe('SqliteSessionStore', () => {
  let db;
  let store;
  const future = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const past = () => new Date(Date.now() - 1000).toISOString();

  beforeEach(() => {
    db = openDb(':memory:');
    migrate(db);
    store = new SqliteSessionStore(db);
  });

  test('저장한 세션을 다시 읽을 수 있고, 같은 ID로 저장하면 덮어쓴다', async () => {
    await call(store, 'set', 'a', { userId: 1, cookie: { expires: future() } });
    await call(store, 'set', 'a', { userId: 2, cookie: { expires: future() } });
    expect((await call(store, 'get', 'a')).userId).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(1);
  });

  test('없는 세션은 null', async () => {
    expect(await call(store, 'get', 'nope')).toBeNull();
  });

  test('만료된 세션은 읽을 때 null 이고 함께 삭제된다', async () => {
    await call(store, 'set', 'old', { userId: 1, cookie: { expires: past() } });
    expect(await call(store, 'get', 'old')).toBeNull();
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(0);
  });

  test('쿠키 만료 시각이 없으면 기본 유효기간(1일)을 쓴다', async () => {
    await call(store, 'set', 'b', { userId: 1, cookie: {} });
    const { expires_at: expiresAt } = db.prepare('SELECT expires_at FROM sessions WHERE sid = ?').get('b');
    expect(expiresAt).toBeGreaterThan(Date.now() + 23 * 60 * 60 * 1000);
  });

  test('touch 는 만료 시각만 연장한다', async () => {
    await call(store, 'set', 'c', { userId: 1, cookie: { expires: past() } });
    await call(store, 'touch', 'c', { cookie: { expires: future() } });
    expect((await call(store, 'get', 'c')).userId).toBe(1);
  });

  test('destroy 로 세션을 지운다 (로그아웃)', async () => {
    await call(store, 'set', 'd', { userId: 1, cookie: { expires: future() } });
    await call(store, 'destroy', 'd');
    expect(await call(store, 'get', 'd')).toBeNull();
  });

  test('clearExpired 는 만료된 세션만 지우고 지운 개수를 돌려준다', async () => {
    await call(store, 'set', 'live', { cookie: { expires: future() } });
    await call(store, 'set', 'dead1', { cookie: { expires: past() } });
    await call(store, 'set', 'dead2', { cookie: { expires: past() } });

    expect(store.clearExpired()).toBe(2);
    expect(db.prepare('SELECT sid FROM sessions').all()).toEqual([{ sid: 'live' }]);
  });

  test('DB 오류는 콜백의 에러로 전달된다', async () => {
    db.close();
    await expect(call(store, 'get', 'x')).rejects.toThrow();
    await expect(call(store, 'set', 'x', {})).rejects.toThrow();
  });
});
