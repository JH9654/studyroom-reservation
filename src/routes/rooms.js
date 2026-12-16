// 스터디룸 API: /api/rooms
const express = require('express');
const { badRequest } = require('../errors');
const { requireLogin, requireRole } = require('../middlewares/auth');
const { requireString, optionalString, requireInt, optionalInt, parseId } = require('../utils/validate');
const { isValidDate } = require('../utils/time');
const rooms = require('../services/room-service');

const router = express.Router();
const db = (req) => req.app.locals.db;

const NAME = ['name', '이름', { max: 50 }];
const LOCATION = ['location', '위치', { min: 0, max: 100 }];
const CAPACITY = ['capacity', '정원', { min: 1, max: 100 }];

// 목록: 학생은 활성 방만, 관리자는 ?all=1 로 비활성 방까지
router.get('/', requireLogin, (req, res) => {
  const includeInactive = req.user.role === 'ADMIN' && req.query.all === '1';
  res.json({ rooms: rooms.listRooms(db(req), { includeInactive }) });
});

router.get('/:id', requireLogin, (req, res) => {
  res.json({ room: rooms.getRoom(db(req), parseId(req.params.id, '스터디룸 ID')) });
});

router.get('/:id/schedule', requireLogin, (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) throw badRequest('VALIDATION_ERROR', '날짜는 YYYY-MM-DD 형식으로 입력해주세요.');
  const schedule = rooms.getRoomSchedule(db(req), parseId(req.params.id, '스터디룸 ID'), date, req.user);
  res.json({ date, schedule });
});

router.post('/', requireRole('ADMIN'), (req, res) => {
  const room = rooms.createRoom(db(req), {
    name: requireString(req.body, ...NAME),
    location: optionalString(req.body, ...LOCATION) ?? '',
    capacity: requireInt(req.body, ...CAPACITY),
  });
  res.status(201).json({ room });
});

router.patch('/:id', requireRole('ADMIN'), (req, res) => {
  const room = rooms.updateRoom(db(req), parseId(req.params.id, '스터디룸 ID'), {
    name: optionalString(req.body, ...NAME),
    location: optionalString(req.body, ...LOCATION),
    capacity: optionalInt(req.body, ...CAPACITY),
  });
  res.json({ room });
});

router.post('/:id/deactivate', requireRole('ADMIN'), (req, res) => {
  const result = rooms.deactivateRoom(db(req), parseId(req.params.id, '스터디룸 ID'), req.user.id);
  res.json(result);
});

router.post('/:id/activate', requireRole('ADMIN'), (req, res) => {
  res.json({ room: rooms.activateRoom(db(req), parseId(req.params.id, '스터디룸 ID')) });
});

module.exports = router;
