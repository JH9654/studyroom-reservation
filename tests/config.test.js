// 환경변수 설정 테스트: 모듈을 매번 새로 불러와 환경별 동작을 확인한다.
const ORIGINAL_ENV = { ...process.env };

function loadConfig(env) {
  process.env = { ...ORIGINAL_ENV, ...env };
  for (const key of Object.keys(env)) if (env[key] === undefined) delete process.env[key];
  let config;
  jest.isolateModules(() => {
    jest.doMock('dotenv', () => ({ config: () => ({}) })); // 로컬 .env 파일의 영향을 받지 않게 한다
    config = require('../src/config');
  });
  return config;
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('config', () => {
  test('운영 환경에서 SESSION_SECRET 이 없으면 실행을 막는다', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', SESSION_SECRET: undefined })).toThrow(
      'SESSION_SECRET',
    );
  });

  test('운영 환경에서 SESSION_SECRET 이 있으면 정상, bcrypt 강도 10', () => {
    const config = loadConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(32) });
    expect(config.env).toBe('production');
    expect(config.bcryptRounds).toBe(10);
  });

  test('PORT, DB_PATH 를 환경변수에서 읽는다', () => {
    const config = loadConfig({ PORT: '4567', DB_PATH: '/tmp/test.db' });
    expect(config.port).toBe(4567);
    expect(config.dbPath).toBe('/tmp/test.db');
  });

  test('테스트 환경에서는 bcrypt 강도를 낮춘다', () => {
    expect(loadConfig({ NODE_ENV: 'test' }).bcryptRounds).toBe(4);
  });
});
