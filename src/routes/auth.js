// 인증 API: /api/auth
const express = require('express');
const { requireString, requireEmail } = require('../utils/validate');
const { requireLogin } = require('../middlewares/auth');
const { signup, login, changePassword } = require('../services/user-service');
const { limiterKey } = require('../middlewares/login-limiter');

const router = express.Router();

/** 로그인 처리: 세션 ID를 새로 발급(세션 고정 공격 방지)하고 userId 를 저장한다. */
function startSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId;
      return req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

// 회원가입 후 바로 로그인 상태가 된다.
router.post('/signup', async (req, res) => {
  const email = requireEmail(req.body);
  // bcrypt 는 72바이트까지만 사용하므로 최대 길이를 제한한다.
  const password = requireString(req.body, 'password', '비밀번호', { min: 8, max: 72, trim: false });
  const name = requireString(req.body, 'name', '이름', { max: 30 });

  const user = await signup(req.app.locals.db, { email, password, name });
  await startSession(req, user.id);
  res.status(201).json({ user });
});

router.post('/login', async (req, res) => {
  const email = requireEmail(req.body);
  const password = requireString(req.body, 'password', '비밀번호', { trim: false, max: 72 });

  const { loginLimiter } = req.app.locals;
  const key = limiterKey(req, email);
  loginLimiter.check(key); // 연속 실패로 막힌 상태면 429

  let user;
  try {
    user = await login(req.app.locals.db, { email, password });
  } catch (err) {
    if (err.code === 'INVALID_CREDENTIALS') loginLimiter.fail(key);
    throw err;
  }
  loginLimiter.succeed(key);
  await startSession(req, user.id);
  res.json({ user });
});

router.post('/logout', requireLogin, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('sid');
    return res.json({ ok: true });
  });
});

router.get('/me', requireLogin, (req, res) => {
  res.json({ user: req.user });
});

// 비밀번호 변경: 현재 비밀번호 확인 후 변경, 다른 기기의 로그인은 끊는다.
router.patch('/password', requireLogin, async (req, res) => {
  const currentPassword = requireString(req.body, 'currentPassword', '현재 비밀번호', { trim: false, max: 72 });
  const newPassword = requireString(req.body, 'newPassword', '새 비밀번호', { min: 8, max: 72, trim: false });

  await changePassword(req.app.locals.db, {
    userId: req.user.id,
    currentPassword,
    newPassword,
    keepSessionId: req.sessionID,
  });
  res.json({ ok: true });
});

module.exports = router;
