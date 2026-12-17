// 상태 전이와 시간 규칙 단위 테스트 (DB 없이 순수 함수 검증)
const {
  assertTransition, validateTimeRange, isOverlap, STATUSES,
} = require('../src/domain/reservation-rules');

const codeOf = (fn) => {
  try {
    fn();
    return null;
  } catch (err) {
    return err.code;
  }
};

describe('상태 전이표', () => {
  // [행동, 허용되는 현재 상태, 바뀔 상태]
  const table = [
    ['update', ['PENDING'], null],
    ['cancel', ['PENDING', 'APPROVED'], 'CANCELLED'],
    ['approve', ['PENDING'], 'APPROVED'],
    ['reject', ['PENDING'], 'REJECTED'],
    ['complete', ['APPROVED'], 'COMPLETED'],
  ];

  describe.each(table)('%s', (action, allowed, to) => {
    test.each(STATUSES)('현재 상태 %s', (current) => {
      if (allowed.includes(current)) {
        expect(assertTransition(action, current)).toBe(to);
      } else {
        expect(codeOf(() => assertTransition(action, current))).toBe('INVALID_STATE_TRANSITION');
      }
    });
  });

  test('종료 상태에서는 어떤 행동도 허용되지 않는다', () => {
    for (const terminal of ['REJECTED', 'CANCELLED', 'COMPLETED']) {
      for (const [action] of table) {
        expect(codeOf(() => assertTransition(action, terminal))).toBe('INVALID_STATE_TRANSITION');
      }
    }
  });

  test('거절 메시지에 현재 상태가 한글로 안내된다', () => {
    expect(() => assertTransition('approve', 'CANCELLED')).toThrow("'취소됨' 상태의 예약은 승인할 수 없습니다.");
  });
});

describe('시간 규칙 (R1-2 ~ R1-4)', () => {
  const now = '2026-12-16T15:00';

  test('정상: 30분 단위, 3시간 이내, 미래', () => {
    expect(codeOf(() => validateTimeRange('2026-12-17T10:00', '2026-12-17T13:00', now))).toBeNull();
    expect(codeOf(() => validateTimeRange('2026-12-17T23:30', '2026-12-18T00:30', now))).toBeNull();
  });

  test('R1-8: 30일 뒤 날짜는 하루 종일 신청 가능 (경계값)', () => {
    expect(codeOf(() => validateTimeRange('2027-01-15T21:00', '2027-01-15T22:00', now))).toBeNull();
    expect(codeOf(() => validateTimeRange('2027-01-15T23:30', '2027-01-16T00:30', now))).toBeNull();
  });

  test.each([
    ['형식 오류', '2026-12-17 10:00', '2026-12-17T11:00', 'INVALID_TIME_FORMAT'],
    ['없는 시각', '2026-12-17T25:00', '2026-12-17T26:00', 'INVALID_TIME_FORMAT'],
    ['30분 단위 아님', '2026-12-17T10:15', '2026-12-17T11:00', 'NOT_30_MIN_UNIT'],
    ['종료가 시작보다 빠름', '2026-12-17T12:00', '2026-12-17T10:00', 'INVALID_TIME_RANGE'],
    ['시작과 종료가 같음', '2026-12-17T12:00', '2026-12-17T12:00', 'INVALID_TIME_RANGE'],
    ['3시간 초과', '2026-12-17T10:00', '2026-12-17T13:30', 'DURATION_TOO_LONG'],
    ['과거 시각', '2026-12-16T14:00', '2026-12-16T15:00', 'START_IN_PAST'],
    ['지금 시작', '2026-12-16T15:00', '2026-12-16T16:00', 'START_IN_PAST'],
    ['31일 뒤', '2027-01-16T10:00', '2027-01-16T11:00', 'TOO_FAR_AHEAD'],
  ])('%s → %s', (_label, start, end, code) => {
    expect(codeOf(() => validateTimeRange(start, end, now))).toBe(code);
  });
});

describe('시간 겹침 판단', () => {
  test.each([
    ['완전히 겹침', ['10:00', '12:00'], ['10:00', '12:00'], true],
    ['일부 겹침', ['10:00', '12:00'], ['11:00', '13:00'], true],
    ['안에 포함', ['10:00', '13:00'], ['11:00', '12:00'], true],
    ['끝과 시작이 맞닿음', ['10:00', '12:00'], ['12:00', '13:00'], false],
    ['떨어져 있음', ['10:00', '11:00'], ['14:00', '15:00'], false],
  ])('%s', (_label, [a1, a2], [b1, b2], expected) => {
    const t = (hm) => `2026-12-17T${hm}`;
    expect(isOverlap(t(a1), t(a2), t(b1), t(b2))).toBe(expected);
    expect(isOverlap(t(b1), t(b2), t(a1), t(a2))).toBe(expected); // 순서를 바꿔도 같은 결과
  });
});
