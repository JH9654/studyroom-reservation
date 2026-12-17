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

describe('requireInt', () => {
  test('정수와 숫자 문자열을 허용한다', () => {
    expect(requireInt({ n: 4 }, 'n', '인원')).toBe(4);
    expect(requireInt({ n: ' 4 ' }, 'n', '인원')).toBe(4);
  });

  test.each([
    ['소수', 4.5],
    ['소수 문자열', '4.5'],
    ['빈 문자열', ''],
    ['문자', 'abc'],
    ['불리언', true],
    ['없음', undefined],
  ])('%s → 정수 오류', (_, n) => {
    expectValidationError(() => requireInt({ n }, 'n', '인원'), '정수로 입력해주세요');
  });

  test('범위를 벗어나면 오류, 경계값은 허용', () => {
    expectValidationError(() => requireInt({ n: 0 }, 'n', '인원', { min: 1 }), '1 이상');
    expectValidationError(() => requireInt({ n: 51 }, 'n', '정원', { max: 50 }), '50 이하');
    expect(requireInt({ n: 1 }, 'n', '인원', { min: 1, max: 50 })).toBe(1);
    expect(requireInt({ n: 50 }, 'n', '인원', { min: 1, max: 50 })).toBe(50);
  });
});

describe('optionalInt', () => {
  test('값이 없으면 undefined, 있으면 검사', () => {
    expect(optionalInt({}, 'n', '인원')).toBeUndefined();
    expect(optionalInt({ n: null }, 'n', '인원')).toBeUndefined();
    expect(optionalInt({ n: '3' }, 'n', '인원')).toBe(3);
    expectValidationError(() => optionalInt({ n: 'x' }, 'n', '인원'));
  });
});

describe('requireEmail', () => {
  test('소문자로 통일하고 공백을 제거한다', () => {
    expect(requireEmail({ email: '  Student1@Example.COM ' })).toBe('student1@example.com');
  });

  test.each(['student', 'a@b', '@example.com', 'a b@example.com', 'a@@example.com'])(
    '형식 오류: %s',
    (email) => {
      expectValidationError(() => requireEmail({ email }), '이메일 형식');
    },
  );

  test('100자를 넘으면 오류', () => {
    expectValidationError(() => requireEmail({ email: `${'a'.repeat(95)}@x.com` }), '100자 이하');
  });
});

describe('parseId', () => {
  test('양의 정수 문자열을 숫자로 바꾼다', () => {
    expect(parseId('12')).toBe(12);
  });

  test.each(['0', '-1', '1.5', 'abc', ''])('잘못된 ID: "%s"', (raw) => {
    expectValidationError(() => parseId(raw, '예약 ID'), '예약 ID가 올바르지 않습니다.');
  });
});
