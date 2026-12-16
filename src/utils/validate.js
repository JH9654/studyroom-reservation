// 요청 본문 입력값 검사. 실패하면 400 VALIDATION_ERROR 를 던지고, 성공하면 정리된 값을 돌려준다.
const { badRequest } = require('../errors');

const fail = (message) => badRequest('VALIDATION_ERROR', message);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 필수 문자열. trim:false 이면 앞뒤 공백을 그대로 둔다 (비밀번호용). */
function requireString(body, field, label, { min = 1, max = 200, trim = true } = {}) {
  const raw = (body ?? {})[field];
  if (typeof raw !== 'string') throw fail(`${label}은(는) 필수 입력입니다.`);
  const value = trim ? raw.trim() : raw;
  if (value.length < min) {
    throw fail(min <= 1 ? `${label}은(는) 필수 입력입니다.` : `${label}은(는) ${min}자 이상이어야 합니다.`);
  }
  if (value.length > max) throw fail(`${label}은(는) ${max}자 이하여야 합니다.`);
  return value;
}

/** 선택 문자열: 값이 없으면 undefined */
function optionalString(body, field, label, options) {
  const raw = (body ?? {})[field];
  if (raw === undefined || raw === null) return undefined;
  return requireString(body, field, label, options);
}

/** 필수 정수. 숫자 문자열("4")도 허용한다. */
function requireInt(body, field, label, { min = -Infinity, max = Infinity } = {}) {
  const raw = (body ?? {})[field];
  const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  if (!Number.isInteger(value)) throw fail(`${label}은(는) 정수로 입력해주세요.`);
  if (value < min) throw fail(`${label}은(는) ${min} 이상이어야 합니다.`);
  if (value > max) throw fail(`${label}은(는) ${max} 이하여야 합니다.`);
  return value;
}

/** 선택 정수: 값이 없으면 undefined */
function optionalInt(body, field, label, options) {
  const raw = (body ?? {})[field];
  if (raw === undefined || raw === null) return undefined;
  return requireInt(body, field, label, options);
}

/** 이메일: 소문자로 통일해서 돌려준다. */
function requireEmail(body, field = 'email') {
  const value = requireString(body, field, '이메일', { max: 100 }).toLowerCase();
  if (!EMAIL_RE.test(value)) throw fail('이메일 형식이 올바르지 않습니다.');
  return value;
}

/** URL 경로의 :id 를 양의 정수로 변환 */
function parseId(raw, label = 'ID') {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) throw fail(`${label}가 올바르지 않습니다.`);
  return value;
}

module.exports = { requireString, optionalString, requireInt, optionalInt, requireEmail, parseId };
