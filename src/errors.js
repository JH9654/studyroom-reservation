// 서비스 전체에서 사용하는 에러 형식.
// 업무 규칙 위반을 던지면 에러 핸들러가 { error: { code, message } } 로 응답한다.
class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

const badRequest = (code, message) => new AppError(400, code, message); // 입력값 오류
const unauthorized = (code, message) => new AppError(401, code, message); // 로그인 필요
const forbidden = (code, message) => new AppError(403, code, message); // 권한 없음
const notFound = (code, message) => new AppError(404, code, message); // 대상 없음
const conflict = (code, message) => new AppError(409, code, message); // 상태·중복 충돌

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
