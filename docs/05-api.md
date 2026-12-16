# 05. API 명세

- 기본 경로: `/api`
- 인증: 로그인하면 세션 쿠키가 발급되고, 이후 요청에 쿠키가 자동으로 포함된다.
- 요청·응답 형식: JSON

## 공통 에러 응답

```json
{ "error": { "code": "RESERVATION_OVERLAP", "message": "같은 시간에 승인된 예약이 있습니다." } }
```

| HTTP 상태 | 의미 |
|---|---|
| 400 | 입력값 오류 (필수값 누락, 형식 오류) |
| 401 | 로그인 필요 |
| 403 | 권한 없음 (다른 사람 예약, 관리자 전용) |
| 404 | 대상 없음 |
| 409 | 현재 상태에서 허용되지 않는 요청 (중복, 상태 전이 불가) |

## 인증

| 메서드 | 경로 | 권한 | 설명 |
|---|---|---|---|
| POST | `/api/auth/signup` | 누구나 | 회원가입 (학생) |
| POST | `/api/auth/login` | 누구나 | 로그인 |
| POST | `/api/auth/logout` | 로그인 | 로그아웃 |
| GET | `/api/auth/me` | 로그인 | 내 정보 |

## 스터디룸

| 메서드 | 경로 | 권한 | 설명 |
|---|---|---|---|
| GET | `/api/rooms` | 로그인 | 활성 스터디룸 목록 (관리자는 `?all=1`로 비활성 포함) |
| GET | `/api/rooms/:id` | 로그인 | 스터디룸 상세 |
| GET | `/api/rooms/:id/schedule?date=YYYY-MM-DD` | 로그인 | 해당 날짜의 예약 현황 |
| POST | `/api/rooms` | 관리자 | 스터디룸 등록 |
| PATCH | `/api/rooms/:id` | 관리자 | 스터디룸 수정 |
| POST | `/api/rooms/:id/deactivate` | 관리자 | 비활성화 (규칙 S3) |
| POST | `/api/rooms/:id/activate` | 관리자 | 다시 활성화 |

### 스터디룸 에러 코드

| 코드 | 상태 | 상황 |
|---|---|---|
| `ROOM_NOT_FOUND` | 404 | 없는 스터디룸 |
| `ROOM_NAME_TAKEN` | 409 | 이름 중복 (S1, S2) |
| `CAPACITY_BELOW_RESERVATION` | 409 | 진행 중 예약 인원보다 정원을 줄이려 함 (S2) |
| `ROOM_HAS_APPROVED_RESERVATIONS` | 409 | 남은 승인 예약이 있어 비활성화 불가 (S3) |
| `ROOM_ALREADY_INACTIVE` / `ROOM_ALREADY_ACTIVE` | 409 | 이미 해당 상태 |

### 예약 현황 응답 예시

학생에게는 다른 사람의 이름을 숨기고 `mine`(내 예약 여부)만 보여준다. 관리자 응답에는 `userName`이 추가된다.

```json
{
  "date": "2026-12-20",
  "schedule": [
    { "id": 3, "startAt": "2026-12-20T09:00", "endAt": "2026-12-20T10:00", "status": "APPROVED", "mine": true },
    { "id": 5, "startAt": "2026-12-20T13:00", "endAt": "2026-12-20T15:00", "status": "PENDING", "mine": false }
  ]
}
```

## 예약

| 메서드 | 경로 | 권한 | 설명 | 규칙 |
|---|---|---|---|---|
| POST | `/api/reservations` | 학생 | 예약 신청 | R1 |
| GET | `/api/reservations/me` | 로그인 | 내 예약 목록 | |
| GET | `/api/reservations` | 관리자 | 전체 예약 목록 (`?status=PENDING`) | |
| GET | `/api/reservations/:id` | 본인 / 관리자 | 예약 상세 + 상태 이력 | |
| PATCH | `/api/reservations/:id` | 본인 | 목적·인원 수정 | R6 |
| POST | `/api/reservations/:id/cancel` | 본인 | 취소 | R4 |
| POST | `/api/reservations/:id/approve` | 관리자 | 승인 (트랜잭션) | R2 |
| POST | `/api/reservations/:id/reject` | 관리자 | 거절 (`reason` 필수) | R3 |
| POST | `/api/reservations/:id/complete` | 관리자 | 이용 완료 | R5 |

## 요청 예시

### 예약 신청

```http
POST /api/reservations
Content-Type: application/json

{
  "roomId": 1,
  "startAt": "2026-12-20T10:00",
  "endAt": "2026-12-20T12:00",
  "purpose": "알고리즘 스터디",
  "headcount": 4
}
```

응답 `201 Created`

```json
{ "reservation": { "id": 7, "status": "PENDING", "...": "..." } }
```
