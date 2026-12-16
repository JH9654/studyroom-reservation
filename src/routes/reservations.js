// 예약 API: /api/reservations
// 각 요청은 인증 → 권한(미들웨어) → 상태·조건(서비스) → 저장(트랜잭션) 순서로 검사된다.
const express = require('express');
const { badRequest } = require('../errors');
const { requireLogin, requireRole } = require('../middlewares/auth');
const { requireString, optionalString, requireInt, optionalInt, parseId } = require('../utils/validate');
const { STATUSES } = require('../domain/reservation-rules');
const service = require('../services/reservation-service');
const workflow = require('../services/reservation-workflow');

const router = express.Router();
const db = (req) => req.app.locals.db;
const idOf = (req) => parseId(req.params.id, '예약 ID');

const PURPOSE = ['purpose', '사용 목적', { max: 100 }];
const HEADCOUNT = ['headcount', '인원', { min: 1, max: 100 }];

function parseStatusQuery(value) {
  if (value === undefined || value === '') return undefined;
  if (!STATUSES.includes(value)) {
    throw badRequest('VALIDATION_ERROR', `상태는 ${STATUSES.join(', ')} 중 하나여야 합니다.`);
  }
  return value;
}

// R1: 예약 신청 (학생)
router.post('/', requireRole('STUDENT'), (req, res) => {
  // R1-1: 필수값
  const input = {
    roomId: requireInt(req.body, 'roomId', '스터디룸', { min: 1 }),
    startAt: requireString(req.body, 'startAt', '시작 시각', { max: 16 }),
    endAt: requireString(req.body, 'endAt', '종료 시각', { max: 16 }),
    purpose: requireString(req.body, ...PURPOSE),
    headcount: requireInt(req.body, ...HEADCOUNT),
  };
  const reservation = service.createReservation(db(req), req.user, input);
  res.status(201).json({ reservation });
});

// 내 예약 목록
router.get('/me', requireLogin, (req, res) => {
  const status = parseStatusQuery(req.query.status);
  res.json({ reservations: service.listMyReservations(db(req), req.user.id, { status }) });
});

// 전체 예약 목록 (관리자)
router.get('/', requireRole('ADMIN'), (req, res) => {
  const status = parseStatusQuery(req.query.status);
  const roomId = req.query.roomId ? parseId(req.query.roomId, '스터디룸 ID') : undefined;
  res.json({ reservations: service.listAllReservations(db(req), { status, roomId }) });
});

// 상세 + 상태 이력 (본인 또는 관리자)
router.get('/:id', requireLogin, (req, res) => {
  res.json(service.getReservationDetail(db(req), idOf(req), req.user));
});

// R6: 목적·인원 수정 (본인, 승인 대기 상태)
router.patch('/:id', requireLogin, (req, res) => {
  const changes = {
    purpose: optionalString(req.body, ...PURPOSE),
    headcount: optionalInt(req.body, ...HEADCOUNT),
  };
  if (changes.purpose === undefined && changes.headcount === undefined) {
    throw badRequest('VALIDATION_ERROR', '수정할 항목(사용 목적, 인원)을 입력해주세요.');
  }
  res.json({ reservation: service.updateReservation(db(req), idOf(req), req.user, changes) });
});

// R4: 취소 (본인)
router.post('/:id/cancel', requireLogin, (req, res) => {
  res.json(workflow.cancelReservation(db(req), idOf(req), req.user));
});

// R2: 승인 (관리자)
router.post('/:id/approve', requireRole('ADMIN'), (req, res) => {
  res.json(workflow.approveReservation(db(req), idOf(req), req.user));
});

// R3: 거절 (관리자, 사유 필수)
router.post('/:id/reject', requireRole('ADMIN'), (req, res) => {
  const reason = requireString(req.body, 'reason', '거절 사유', { max: 200 });
  res.json(workflow.rejectReservation(db(req), idOf(req), req.user, reason));
});

// R5: 이용 완료 (관리자)
router.post('/:id/complete', requireRole('ADMIN'), (req, res) => {
  res.json(workflow.completeReservation(db(req), idOf(req), req.user));
});

module.exports = router;
