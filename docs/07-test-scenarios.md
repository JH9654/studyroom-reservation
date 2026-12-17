# 07. 테스트 시나리오와 결과

## 실행 방법과 요약

```bash
npm test                 # 자동화 테스트 전체
npm run test:coverage    # 커버리지 포함
npm run lint             # ESLint 코드 검사
```

GitHub에 push 할 때마다 GitHub Actions 가 Node.js 22·24 에서 린트와 테스트를 자동 실행한다.

| 항목 | 결과 (2026-12-17 최종) |
|---|---|
| 테스트 파일 | 22개 |
| 테스트 케이스 | **252개 모두 통과** |
| 코드 커버리지 (src, server.js 제외) | 구문 97.4% · 분기 88.8% · 함수 97.0% · 줄 97.8% |
| 테스트 DB | 테스트마다 새 메모리 DB(`:memory:`)를 만들어 서로 영향을 주지 않음 |

각 시나리오는 **준비 상태 → 수행 동작 → 예상 결과 → 실제 결과** 순서로 기록했다.
"근거"는 해당 내용을 검증하는 자동화 테스트 파일이다.

---

## 1. 정상 처리

| ID | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 | 근거 |
|---|---|---|---|---|---|
| N-1 | 가입하지 않은 사용자 | 이메일·비밀번호(8자 이상)·이름으로 회원가입 | 201, 학생으로 생성되고 바로 로그인, 비밀번호는 bcrypt 해시로 저장 | 통과 | `auth.signup.test.js` |
| N-2 | 학생 로그인, 활성 방(정원 6) | 내일 10:00–12:00, 4명 예약 신청 | 201, `PENDING` 저장, 이력 1건(신청) | 통과 | `reservations.create.test.js` |
| N-3 | `PENDING` 예약 | 관리자가 승인 | `APPROVED`, 이력에 `PENDING → APPROVED` | 통과 | `reservations.approve.test.js` |
| N-4 | 시작 시각이 지난 `APPROVED` 예약 | 관리자가 이용 완료 처리 | `COMPLETED` | 통과 | `reservations.reject-complete.test.js` |
| N-5 | 본인의 `PENDING` 예약 | 목적·인원 수정 후 다시 조회 | 수정한 값이 유지됨 (새로고침 후에도 반영) | 통과 | `reservations.view-update.test.js` |
| N-6 | 관리자 로그인 | 스터디룸 등록 후 다시 조회 | 201, 다시 조회해도 남아 있음 | 통과 | `rooms.admin.test.js` |

## 2. 인증·권한 위반

| ID | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 | 근거 |
|---|---|---|---|---|---|
| A-1 | 로그인하지 않음 | 예약 신청, 내 정보 조회, 방 목록 조회 | 401 `LOGIN_REQUIRED` | 통과 | `reservations.create`, `auth.login`, `rooms.admin` |
| A-2 | 학생 A의 `PENDING` 예약, 학생 B 로그인 | B가 A의 예약 취소 | 403 `NOT_OWNER`, A의 예약은 `PENDING` 그대로 | 통과 | `reservations.cancel.test.js` |
| A-3 | 같은 상황 | B가 A의 예약 수정·상세 조회 | 403, 기존 값 유지 | 통과 | `reservations.view-update.test.js` |
| A-4 | 학생 로그인 | 승인·거절·이용 완료 API 직접 호출 | 403 `FORBIDDEN`, 상태 유지 | 통과 | `reservations.approve`, `reservations.reject-complete` |
| A-5 | 학생 로그인 | 방 등록·수정·비활성화, 전체 예약 목록 | 403, DB 변경 없음 | 통과 | `rooms.admin`, `rooms.deactivate`, `reservations.view-update` |
| A-6 | 회원가입 요청 | 본문에 `role: "ADMIN"` 포함 | 학생으로만 가입 (관리자 생성 불가) | 통과 | `auth.signup.test.js` |
| A-7 | 관리자 로그인 | 학생 예약을 대신 취소 | 403 (관리자는 취소가 아니라 거절 사용) | 통과 | `reservations.cancel.test.js` |
| A-8 | 로그인 후 사용자가 DB에서 삭제됨 | 같은 쿠키로 요청 | 401 (세션의 사용자를 매번 DB에서 다시 확인) | 통과 | `auth.login.test.js` |
| A-9 | 학생 로그인 | 틀린 비밀번호로 5번 로그인 후 올바른 비밀번호로 로그인 | 429 `TOO_MANY_ATTEMPTS`, 남은 시간 안내 (U5) | 통과 | `login-limiter.test.js` |
| A-10 | 같은 학생이 두 기기에서 로그인 | 한 기기에서 비밀번호 변경 | 변경한 기기는 유지, 다른 기기는 401 (U4) | 통과 | `auth.password.test.js` |
| A-11 | — | 모든 응답의 헤더 확인 | CSP(인라인 스크립트 금지), `X-Frame-Options: DENY`, `nosniff`, 서버 종류 숨김 | 통과 | `security-headers.test.js` |

## 3. 입력·상태 오류

| ID | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 | 근거 |
|---|---|---|---|---|---|
| V-1 | 학생 로그인 | 방·목적 누락, 인원 0 | 400 `VALIDATION_ERROR`, 저장 안 됨 | 통과 | `reservations.create.test.js` |
| V-2 | 학생 로그인 | 10:10 시작 / 종료가 시작보다 빠름 / 3시간 30분 / 어제 시각 | 400 `NOT_30_MIN_UNIT` / `INVALID_TIME_RANGE` / `DURATION_TOO_LONG` / `START_IN_PAST` | 통과 | `reservations.create`, `reservation-rules` |
| V-3 | 정원 6인 방 | 7명으로 신청·수정 | 409 `OVER_CAPACITY` | 통과 | `reservations.create`, `reservations.view-update` |
| V-4 | 비활성화된 방 | 예약 신청 / 해당 방 신청 승인 | 409 `ROOM_INACTIVE` | 통과 | `reservations.create`, `reservations.approve` |
| V-5 | 같은 방 10–12시 `APPROVED` | 11–13시 신청 | 409 `ROOM_TIME_TAKEN` | 통과 | `reservations.create.test.js` |
| V-6 | 같은 방 08–10시 `APPROVED` | 10–12시 신청 (끝과 시작이 맞닿음) | 201 (겹침으로 보지 않음) | 통과 | `reservations.create.test.js` |
| V-7 | `CANCELLED` 예약 | 관리자가 승인 | 409 `INVALID_STATE_TRANSITION`, "'취소됨' 상태의 예약은 승인할 수 없습니다." | 통과 | `reservation-rules.test.js` |
| V-8 | 5가지 행동 × 5가지 상태 | 모든 조합 시도 | 상태 전이표에 있는 조합만 허용, 나머지 거절 | 통과 (25개 조합) | `reservation-rules.test.js` |
| V-9 | 이미 시작된 `APPROVED` 예약 | 학생이 취소 | 409 `ALREADY_STARTED` | 통과 | `reservations.cancel.test.js` |
| V-10 | 내일 시작하는 `APPROVED` 예약 | 이용 완료 처리 | 409 `NOT_STARTED_YET` | 통과 | `reservations.reject-complete.test.js` |
| V-11 | `PENDING` 예약 | 거절 사유 없이(공백) 거절 | 400, 상태 유지 | 통과 | `reservations.reject-complete.test.js` |
| V-12 | 진행 중 예약 인원 5명 | 방 정원을 4로 수정 | 409 `CAPACITY_BELOW_RESERVATION` | 통과 | `rooms.admin.test.js` |
| V-13 | — | 깨진 JSON 본문 전송 | 400 `INVALID_JSON` | 통과 | `auth.signup.test.js` |
| V-14 | 학생 로그인 | 31일 뒤 날짜로 신청 | 400 `TOO_FAR_AHEAD`, 30일 뒤 날짜는 허용 (R1-8) | 통과 | `reservations.create`, `reservation-rules` |
| V-15 | 학생 로그인 | 비밀번호 변경 시 현재 비밀번호 틀림 / 새 비밀번호가 현재와 같음 | 400 `WRONG_CURRENT_PASSWORD` / `SAME_PASSWORD`, 비밀번호 유지 | 통과 | `auth.password.test.js` |

## 4. 중복 요청

| ID | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 | 근거 |
|---|---|---|---|---|---|
| D-1 | 학생 로그인 | **같은 신청을 동시에 두 번** 전송 | 하나는 201, 하나는 409. 예약·이력 각각 1건 | 통과 | `reservations.create.test.js` |
| D-2 | 본인이 같은 시간대에 다른 방을 신청함 | 같은 시간대 신청 | 409 `DUPLICATE_RESERVATION` | 통과 | `reservations.create.test.js` |
| D-3 | `PENDING` 예약 | 승인을 연속 두 번 | 첫 번째 200, 두 번째 409. 이력 1건 | 통과 | `reservations.approve.test.js` |
| D-4 | `PENDING` 예약 | 취소를 연속 두 번 | 첫 번째 200, 두 번째 409. 이력 1건 | 통과 | `reservations.cancel.test.js` |
| D-5 | 가입된 이메일 | 대소문자만 다른 같은 이메일로 가입 | 409 `EMAIL_TAKEN`, 사용자 1명 | 통과 | `auth.signup.test.js` |
| D-6 | 활성 방 | 비활성화를 두 번 | 두 번째 409 `ROOM_ALREADY_INACTIVE` | 통과 | `rooms.deactivate.test.js` |

중복 방지는 세 겹으로 처리한다.
1. 화면: 요청 중에는 버튼을 비활성화한다 (`withBusy`).
2. 서버: 규칙 R1-7 검사와 **조건부 UPDATE**(`WHERE id = ? AND status = 현재상태`)를 쓴다. 두 번째 요청은 바뀌는 행이 0건이라 거절된다.
3. DB: 진행 중 예약에 **부분 유니크 인덱스**를 둔다. 서버 검사가 빠져도 같은 신청이 두 번 저장되지 않는다.

## 5. 처리 도중 오류 (트랜잭션 일관성)

여러 데이터를 함께 바꾸는 작업에서, DB 트리거로 **마지막 단계를 일부러 실패**시킨 뒤 데이터를 확인했다.

| ID | 준비 상태 | 수행 동작 | 예상 결과 | 실제 결과 | 근거 |
|---|---|---|---|---|---|
| T-1 | 겹치는 `PENDING` 신청 2건. 자동 거절 단계에서 실패하도록 트리거 설정 | 관리자가 한 건 승인 | 500, **먼저 처리된 승인까지 되돌려져** 두 건 모두 `PENDING`, 이력 0건 | 통과 | `reservations.approve.test.js` |
| T-2 | `PENDING` 신청 2건이 있는 방. 방 상태 변경 단계에서 실패하도록 트리거 설정 | 관리자가 방 비활성화 | 500, 앞에서 거절한 신청도 `PENDING` 으로 복구, 방은 활성 그대로 | 통과 | `rooms.deactivate.test.js` |
| T-3 | 겹치는 `PENDING` 신청 3건 (겹침 1, 맞닿음 1, 다른 방 1) | 관리자가 한 건 승인 | 겹치는 1건만 `REJECTED`, 나머지는 그대로 | 통과 | `reservations.approve.test.js` |
| T-4 | 예약 신청 | 신청 | 예약 저장과 이력 기록이 함께 반영 (한쪽만 저장되지 않음) | 통과 | `reservations.create.test.js` |
| T-5 | DB 연결 종료 | `/api/health` 호출 | 503 — 배포 스크립트가 실패로 감지 | 통과 | `health.test.js` |

## 6. 실제 화면 확인 (브라우저)

로컬 서버(시드 데이터)와 JCloud 배포 주소에서 직접 조작해 확인했다.

| ID | 화면 | 수행 동작 | 확인 내용 | 결과 |
|---|---|---|---|---|
| UI-1 | 로그인 | 틀린 비밀번호로 로그인 | "이메일 또는 비밀번호가 올바르지 않습니다." 표시 | 통과 |
| UI-2 | 예약하기 | 내일 날짜 선택 | 내 승인 예약은 "내 예약", 다른 사람 신청은 "신청 대기"로 표시. 지난 시간은 선택 불가 | 통과 |
| UI-3 | 예약하기 | 승인된 예약과 겹치게 신청 | 서버의 거절 이유가 폼 아래에 표시됨 | 통과 |
| UI-4 | 예약하기 | 빈 시간 신청 | 접수 안내 표시 후 시간표에 "내 예약"으로 즉시 반영 | 통과 |
| UI-5 | 내 예약 | 정원 초과 인원으로 수정 | 수정 창 안에 "정원은 6명입니다" 표시, 저장 안 됨 | 통과 |
| UI-6 | 내 예약 | 이력 보기 | 신청 → 승인 이력과 처리자·시각 표시 | 통과 |
| UI-7 | 브라우저 콘솔 | 학생 계정으로 승인 API 직접 호출 | 403 (버튼을 숨겨도 서버가 검사) | 통과 |
| UI-8 | 관리자 | 거절 사유 없이 거절 → 사유 입력 후 거절 | 처음에는 오류, 두 번째는 처리 | 통과 |
| UI-9 | 관리자 | 겹치는 신청 2건 중 하나 승인 | "겹치는 신청 1건은 자동 거절" 안내, 목록에서 둘 다 사라짐, 전체 예약에 거절 사유 표시 | 통과 |
| UI-10 | 관리자 | 승인 예약이 남은 방 비활성화 | 거절 이유 표시, 방은 운영 중 유지 | 통과 |
| UI-11 | 관리자 | 어제 시작한 승인 예약 이용 완료 | `이용 완료`로 변경 | 통과 |
| UI-12 | 휴대폰 (좁은 화면) | 로그인 화면 | 카드가 화면 끝에 붙는 문제 발견 → 좌우 여백 추가 후 해결 | 수정 후 통과 |
| UI-13 | 모든 화면 | CSP 적용 후 학생·관리자 화면 전체 조작 | 콘솔 오류·CSP 위반 없음 | 통과 |
| UI-14 | 예약하기 | 키보드(Tab·Enter)로 스터디룸 선택 | 처음에는 방 카드를 키보드로 고를 수 없었음 → button 으로 바꾸고 선택 후 포커스 유지 | 수정 후 통과 |
| UI-15 | 모든 화면 | 서버 오류(500) 상황에서 화면 열기 | 처음에는 로그인 화면으로 튕김 → 401 일 때만 이동, 나머지는 오류 안내 | 수정 후 통과 |
| UI-16 | 예약하기 | 방·날짜 선택 후 새로고침, 전날·다음 날 버튼 | 주소(`?room=&date=`)로 상태 유지, 30일 범위 밖으로 이동 불가 | 통과 |
| UI-17 | 상단 메뉴 | 비밀번호 변경: 확인 입력 불일치 → 현재 비밀번호 틀림 → 성공 | 각 단계 안내 메시지, 성공 시 창 닫힘 | 통과 |

## 7. 배포 환경 확인 (JCloud)

| ID | 수행 동작 | 확인 내용 | 결과 |
|---|---|---|---|
| P-1 | 외부 PC에서 `http://s.jedutools.io:44199` 접속 | 화면 200, `/api/health` 정상 | 통과 |
| P-2 | 외부에서 로그인하지 않고 API 호출 | 401 | 통과 |
| P-3 | 외부에서 학생 신청 → 학생이 승인 시도 → 관리자 승인 → 조회 | 신청 저장, 학생 승인 403, 관리자 승인 후 이력 `PENDING → APPROVED` | 통과 |
| P-4 | 휴대폰(모바일 데이터)으로 접속·로그인 | 다른 네트워크에서 접속·로그인 가능 | 통과 |
| P-5 | `bash scripts/deploy.sh` 로 코드 업데이트 | pull → 설치 → 마이그레이션 → 재시작 → 상태 확인 모두 성공, 변경 사항 반영 | 통과 |
| P-6 | pm2 상태 확인 | `online`, 재부팅 시 자동 실행(`pm2-ubuntu` 서비스 enabled) | 통과 |

## 8. 해결한 문제와 알려진 제한사항

### 테스트 중 발견해 해결한 문제

| 문제 | 발견 경로 | 해결 |
|---|---|---|
| 예약하기 화면의 기본 시작 시각(08:00)이 이미 지난 시간이라, 지난 칸이 선택된 것처럼 보임 | 화면 확인 | 지난 칸·예약된 칸이면 첫 번째 빈 칸으로 자동 이동 |
| 시간표의 "내 예약" 칸이 흐리게 보여 비어 있는 칸과 헷갈림 | 화면 확인 | 비활성 버튼 흐림 효과 대신 색으로 구분 |
| 시드 데이터에 겹치는 신청이 없어 자동 거절을 시연할 수 없음 | 화면 확인 | 시연용 겹치는 신청, 이용 완료 대상 예약 추가 |
| 만료된 로그인 세션이 DB에서 지워지지 않고 계속 쌓임 | 커버리지 측정 중 호출되지 않는 함수 발견 | 서버 시작 시·1시간마다 정리, 단위 테스트 추가 |
| 휴대폰 화면에서 로그인 카드가 화면 끝에 붙음 | 배포 후 좁은 화면 확인 | 좌우 여백 추가 |
| 휴대폰에서 상단 메뉴 글자가 세로로 깨짐 | 보고서 캡처 | 600px 이하에서 메뉴를 아래 줄로 |
| 서버·네트워크 오류 때 로그인 화면으로 튕김 | ESLint 가 사용하지 않는 에러 변수를 지적 → 코드 확인 | 401 일 때만 로그인 화면으로 |
| 스터디룸 카드를 키보드로 고를 수 없음 | 접근성 점검 | div → button, 선택 후 포커스 유지 |
| 필요 Node.js 버전이 18 이상으로 잘못 적혀 있음 | GitHub Actions 의 Node 20 테스트가 비정상 종료 | better-sqlite3 요구사항에 맞춰 22 이상으로 수정 |

### 알려진 제한사항

- **단일 서버 프로세스 전제**: SQLite 한 파일과 한 프로세스(pm2 `instances: 1`)에서 트랜잭션으로 일관성을 지킨다. 여러 서버로 늘리려면 PostgreSQL 같은 DB 서버와 행 잠금이 필요하다. (그래도 DB의 부분 유니크 인덱스는 같은 신청이 중복 저장되는 것을 막는다.)
- **운영 시간 표시**: 시간표 화면은 08:00–22:00만 보여준다. 서버 규칙에는 운영 시간 제한이 없어서, API로는 다른 시간도 신청할 수 있다.
- **HTTP**: JCloud 포트 포워딩 주소가 HTTP라서 쿠키에 `Secure` 옵션을 쓰지 않았다. HTTPS 환경에서는 켜야 한다.
- **비밀번호 찾기·알림 없음**: 범위 밖으로 정했다 (`docs/01-topic.md`).
