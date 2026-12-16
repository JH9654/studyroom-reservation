// 모든 에러를 같은 JSON 형식으로 바꿔 응답한다.
const { AppError, notFound } = require('../errors');

/** 등록되지 않은 /api 경로 */
function apiNotFound(req, res, next) {
  next(notFound('NOT_FOUND', '요청한 API를 찾을 수 없습니다.'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }

  // express.json() 이 JSON 해석에 실패한 경우
  if (err.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: '요청 본문이 올바른 JSON 형식이 아닙니다.' } });
  }
  if (err.type === 'entity.too.large') {
    return res
      .status(413)
      .json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '요청 본문이 너무 큽니다.' } });
  }

  // 예상하지 못한 오류: 내부 내용은 서버 로그에만 남기고 사용자에게는 일반 메시지만 보낸다.
  console.error('[error]', err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' },
  });
}

module.exports = { apiNotFound, errorHandler };
