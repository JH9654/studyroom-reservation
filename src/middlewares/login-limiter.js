// 로그인 시도 제한: 같은 IP·이메일 조합으로 연속 실패하면 잠시 로그인을 막는다.
// 비밀번호를 무작위로 대입하는 공격(brute force)을 느리게 만드는 목적이다.
// 서버 프로세스가 하나(pm2 instances: 1)이므로 메모리에 기록해도 충분하다.
const { AppError } = require('../errors');

/** 기본: 10분 안에 5번 실패하면 남은 시간 동안 막는다. now 는 테스트에서 시계를 바꾸기 위한 인자. */
function createLoginLimiter({ maxFailures = 5, windowMs = 10 * 60 * 1000, now = Date.now } = {}) {
  /** key → { count, firstAt } */
  const failures = new Map();

  function current(key) {
    const entry = failures.get(key);
    if (entry && now() - entry.firstAt >= windowMs) {
      failures.delete(key); // 기간이 지나면 기록을 지운다
      return undefined;
    }
    return entry;
  }

  return {
    /** 막힌 상태면 429 를 던진다. */
    check(key) {
      const entry = current(key);
      if (entry && entry.count >= maxFailures) {
        const waitMin = Math.ceil((entry.firstAt + windowMs - now()) / 60000);
        throw new AppError(
          429,
          'TOO_MANY_ATTEMPTS',
          `로그인 실패가 너무 많습니다. ${waitMin}분 후에 다시 시도해주세요.`,
        );
      }
    },
    fail(key) {
      const entry = current(key);
      if (entry) entry.count += 1;
      else failures.set(key, { count: 1, firstAt: now() });
    },
    succeed(key) {
      failures.delete(key);
    },
    size() {
      return failures.size;
    },
  };
}

/** IP 와 이메일을 묶어 키로 쓴다. 다른 사람이 내 계정을 막는 일을 줄이기 위해 IP 도 포함한다. */
const limiterKey = (req, email) => `${req.ip}|${email}`;

module.exports = { createLoginLimiter, limiterKey };
