// 한국 시간 계산 함수 단위 테스트
const {
  toKstString,
  nowKst,
  addMinutes,
  isValidDate,
  isValidDateTime,
  diffMinutes,
} = require('../src/utils/time');

describe('toKstString / nowKst', () => {
  test('UTC 시각에 9시간을 더한 한국 시각 문자열을 만든다', () => {
    expect(toKstString(new Date('2026-12-17T01:30:00Z'))).toBe('2026-12-17T10:30');
  });

  test('UTC 기준 전날 저녁은 한국 시간으로 다음 날이 된다', () => {
    expect(toKstString(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01T00:00');
  });

  test('nowKst 는 현재 시각을 같은 형식으로 돌려준다', () => {
    expect(nowKst()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});

describe('addMinutes / diffMinutes', () => {
  test('분을 더하면 날짜와 월이 넘어간다', () => {
    expect(addMinutes('2026-12-17T23:30', 60)).toBe('2026-12-18T00:30');
    expect(addMinutes('2026-12-31T22:00', 180)).toBe('2027-01-01T01:00');
    expect(addMinutes('2026-12-17T10:00', -30)).toBe('2026-12-17T09:30');
  });

  test('두 시각의 차이를 분으로 계산한다', () => {
    expect(diffMinutes('2026-12-17T10:00', '2026-12-17T13:00')).toBe(180);
    expect(diffMinutes('2026-12-17T23:00', '2026-12-18T00:30')).toBe(90);
    expect(diffMinutes('2026-12-17T12:00', '2026-12-17T10:00')).toBe(-120);
  });
});

describe('isValidDate / isValidDateTime', () => {
  test.each(['2026-12-17', '2028-02-29'])('올바른 날짜: %s', (v) => {
    expect(isValidDate(v)).toBe(true);
  });

  test.each(['2026-02-30', '2026-13-01', '2026-2-3', '20261217', '', null, 20261217])(
    '잘못된 날짜: %s',
    (v) => {
      expect(isValidDate(v)).toBe(false);
    },
  );

  test.each(['2026-12-17T10:00', '2026-12-17T23:59'])('올바른 시각: %s', (v) => {
    expect(isValidDateTime(v)).toBe(true);
  });

  test.each(['2026-12-17T24:00', '2026-12-17T10:60', '2026-12-17 10:00', '2026-12-17T10:00:00', undefined])(
    '잘못된 시각: %s',
    (v) => {
      expect(isValidDateTime(v)).toBe(false);
    },
  );
});
