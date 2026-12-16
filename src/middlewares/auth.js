// 인증·권한 미들웨어.
// 화면에서 버튼을 숨기더라도, 실제 허용 여부는 여기서 서버가 최종 판단한다.
const { unauthorized, forbidden } = require('../errors');
const { findUserById } = require('../services/user-service');

/**
 * 세션의 userId 로 사용자를 DB에서 다시 읽어 req.user 에 넣는다.
 * 세션에 역할을 저장하지 않고 매번 읽기 때문에, DB에서 역할이 바뀌면 바로 반영된다.
 */
function loadUser(req, res, next) {
  const userId = req.session && req.session.userId;
  req.user = userId ? findUserById(req.app.locals.db, userId) : null;
  next();
}

/** 로그인한 사용자만 통과 (401) */
function requireLogin(req, res, next) {
  if (!req.user) return next(unauthorized('LOGIN_REQUIRED', '로그인이 필요합니다.'));
  return next();
}

/** 지정한 역할의 사용자만 통과 (401 → 403) */
function requireRole(...roles) {
  return [
    requireLogin,
    (req, res, next) => {
      if (!roles.includes(req.user.role)) {
        return next(forbidden('FORBIDDEN', '이 작업을 할 권한이 없습니다.'));
      }
      return next();
    },
  ];
}

module.exports = { loadUser, requireLogin, requireRole };
