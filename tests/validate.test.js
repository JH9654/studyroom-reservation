// 입력값 검사 함수 단위 테스트
const {
  requireString,
  optionalString,
  requireInt,
  optionalInt,
  requireEmail,
  parseId,
} = require('../src/utils/validate');

// 던진 에러의 status·code·message 를 확인하는 도우미
function expectValidationError(fn, message) {
  try {
    fn();
  } catch (err) {
    expect(err.status).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    if (message) expect(err.message).toContain(message);
    return;
  }
  throw new Error('에러가 발생해야 합니다.');
}

describe('requireString', () => {
  test('앞뒤 공백을 제거한 값을 돌려준다', () => {
    expect(requireString({ name: '  김학생 ' }, 'name', '이름')).toBe('김학생');
  });

  test('trim:false 면 공백을 그대로 둔다 (비밀번호)', () => {
    expect(requireString({ pw: ' a b ' }, 'pw', '비밀번호', { trim: false })).toBe(' a b ');
  });

  test.each([
    ['값 없음', {}],
    ['숫자', { name: 3 }],
    ['null', { name: null }],
    ['공백만', { name: '   ' }],
  ])('%s → 필수 입력 오류', (_, body) => {
    expectValidationError(() => requireString(body, 'name', '이름'), '이름은(는) 필수 입력입니다.');
  });

  test('본문 자체가 없어도 400 (undefined 접근 오류가 나지 않음)', () => {
    expectValidationError(() => requireString(undefined, 'name', '이름'));
  });

  test('최소·최대 길이', () => {
    expectValidationError(() => requireString({ pw: 'short' }, 'pw', '비밀번호', { min: 8 }), '8자 이상');
    expectValidationError(() => requireString({ s: 'abcd' }, 's', '목적', { max: 3 }), '3자 이하');
    expect(requireString({ s: 'abc' }, 's', '목적', { max: 3 })).toBe('abc');
  });
});

describe('optionalString', () => {
  test('값이 없거나 null 이면 undefined', () => {
    expect(optionalString({}, 'memo', '메모')).toBeUndefined();
    expect(optionalString({ memo: null }, 'memo', '메모')).toBeUndefined();
  });

  test('값이 있으면 requireString 과 같은 규칙으로 검사', () => {
    expect(optionalString({ memo: ' 안녕 ' }, 'memo', '메모')).toBe('안녕');
    expectValidationError(() => optionalString({ memo: '' }, 'memo', '메모'));
  });
});
