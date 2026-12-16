-- 같은 방·시간대 겹침 검사(R1-6, R2)를 빠르게 하기 위한 인덱스
CREATE INDEX idx_reservations_room_time ON reservations (room_id, start_at, end_at);

-- 내 예약 목록 조회용
CREATE INDEX idx_reservations_user ON reservations (user_id, start_at);

-- 예약 상세의 상태 이력 조회용
CREATE INDEX idx_logs_reservation ON reservation_logs (reservation_id);

-- 중복 신청 방지(R1-7): 같은 사용자가 같은 방·같은 시작 시각으로
-- 진행 중(PENDING/APPROVED)인 예약을 두 개 만들 수 없다.
-- 버튼을 두 번 눌러 요청이 동시에 들어와도 DB가 하나만 받아들인다.
CREATE UNIQUE INDEX ux_reservations_active
  ON reservations (user_id, room_id, start_at)
  WHERE status IN ('PENDING', 'APPROVED');
