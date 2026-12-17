// 예약 업무 규칙 중 DB 없이 판단할 수 있는 부분 (상태 전이, 시간 규칙).
// 순수 함수로 분리해 단위 테스트로 직접 검증한다.
const { badRequest, conflict } = require('../errors');
const { isValidDateTime, diffMinutes, addMinutes } = require('../utils/time');

const STATUS_LABEL = {
  PENDING: '승인 대기',
  APPROVED: '승인됨',
  REJECTED: '거절됨',
  CANCELLED: '취소됨',
  COMPLETED: '이용 완료',
};
const STATUSES = Object.keys(STATUS_LABEL);
const ACTIVE_STATUSES = ['PENDING', 'APPROVED']; // 시간을 차지하고 있는 상태

/**
 * 상태 전이표 (docs/03-state-diagram.md 와 같은 내용).
 * from 에 없는 상태에서 요청하면 거절한다. 종료 상태(REJECTED, CANCELLED, COMPLETED)는 어디에도 없다.
 */
const ACTIONS = {
  update: { label: '수정', from: ['PENDING'], to: null },
  cancel: { label: '취소', from: ['PENDING', 'APPROVED'], to: 'CANCELLED' },
  approve: { label: '승인', from: ['PENDING'], to: 'APPROVED' },
  reject: { label: '거절', from: ['PENDING'], to: 'REJECTED' },
  complete: { label: '이용 완료 처리', from: ['APPROVED'], to: 'COMPLETED' },
};

/** 현재 상태에서 action 이 허용되는지 확인하고, 바뀔 상태를 돌려준다. */
function assertTransition(action, current) {
  const rule = ACTIONS[action];
  if (!rule) throw new Error(`알 수 없는 행동: ${action}`);
  if (!rule.from.includes(current)) {
    throw conflict(
      'INVALID_STATE_TRANSITION',
      `'${STATUS_LABEL[current]}' 상태의 예약은 ${rule.label}할 수 없습니다.`,
    );
  }
  return rule.to;
}

const SLOT_MINUTES = 30; // R1-2: 30분 단위
const MAX_MINUTES = 180; // R1-3: 최대 3시간
const MAX_DAYS_AHEAD = 30; // R1-8: 오늘부터 30일 뒤 날짜까지 신청 가능

/** R1-2 ~ R1-4: 예약 시간 검사 */
function validateTimeRange(startAt, endAt, now) {
  if (!isValidDateTime(startAt) || !isValidDateTime(endAt)) {
    throw badRequest('INVALID_TIME_FORMAT', '시각은 YYYY-MM-DDTHH:mm 형식으로 입력해주세요.');
  }
  const onSlot = (t) => Number(t.slice(14, 16)) % SLOT_MINUTES === 0;
  if (!onSlot(startAt) || !onSlot(endAt)) {
    throw badRequest('NOT_30_MIN_UNIT', '예약은 30분 단위(정각 또는 30분)로만 할 수 있습니다.');
  }
  const minutes = diffMinutes(startAt, endAt);
  if (minutes <= 0) {
    throw badRequest('INVALID_TIME_RANGE', '종료 시각은 시작 시각보다 늦어야 합니다.');
  }
  if (minutes > MAX_MINUTES) {
    throw badRequest('DURATION_TOO_LONG', `한 번에 최대 ${MAX_MINUTES / 60}시간까지 예약할 수 있습니다.`);
  }
  if (startAt <= now) {
    throw badRequest('START_IN_PAST', '이미 지난 시각은 예약할 수 없습니다.');
  }
  // 날짜 단위로 비교: 오늘이 12/17 이면 1/16 하루 종일까지 가능
  const lastDate = addMinutes(now, MAX_DAYS_AHEAD * 24 * 60).slice(0, 10);
  if (startAt.slice(0, 10) > lastDate) {
    throw badRequest('TOO_FAR_AHEAD', `예약은 오늘부터 ${MAX_DAYS_AHEAD}일 뒤(${lastDate})까지만 신청할 수 있습니다.`);
  }
}

/** 두 구간이 겹치는지. 끝과 시작이 맞닿는 것(10~12, 12~13)은 겹치지 않는다. */
function isOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

module.exports = {
  STATUS_LABEL,
  STATUSES,
  ACTIVE_STATUSES,
  ACTIONS,
  SLOT_MINUTES,
  MAX_MINUTES,
  assertTransition,
  MAX_DAYS_AHEAD,
  validateTimeRange,
  isOverlap,
};
