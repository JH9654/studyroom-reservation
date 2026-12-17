# 학과 스터디룸 예약 서비스

[![CI](https://github.com/JH9654/studyroom-reservation/actions/workflows/ci.yml/badge.svg)](https://github.com/JH9654/studyroom-reservation/actions/workflows/ci.yml)

학생이 학과 스터디룸을 시간 단위로 예약 신청하고, 관리자가 신청을 승인·거절한 뒤 이용 완료를 확인하는 웹서비스입니다.

> 웹서비스설계 Term Project (2026-2)

## 핵심 흐름

```
학생: 로그인 → 스터디룸 조회 → 예약 신청 → (시작 전) 취소 가능
관리자: 신청 목록 확인 → 승인 / 거절 → 이용 완료 처리
```

## 사용 기술

| 구분 | 기술 |
|---|---|
| 서버 | Node.js, Express |
| DB | SQLite (better-sqlite3) |
| 화면 | HTML, CSS, JavaScript |
| 인증 | bcrypt 비밀번호 해시, 세션 쿠키 |
| 테스트 | Jest, supertest |
| 배포 | JCloud, pm2 |

## 문서

- [주제 정의와 범위](docs/01-topic.md)
- [업무 규칙](docs/02-business-rules.md)
- [상태 전이도](docs/03-state-diagram.md)
- [ERD](docs/04-erd.md)
- [API 명세](docs/05-api.md)
- [JCloud 배포](docs/06-deploy.md)
- [테스트 시나리오와 결과](docs/07-test-scenarios.md)
- [제출 체크리스트](docs/08-submission-checklist.md)
- [보고서 PDF](docs/report.pdf)

## 설치·실행

필요 환경: Node.js 22 이상 (better-sqlite3 요구사항. 개발: Node.js 24, 배포: Node.js 22)

```bash
git clone https://github.com/JH9654/studyroom-reservation.git
cd studyroom-reservation
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# .env 를 열어 값을 채운다 (아래 환경변수 표 참고)
npm run db:init
npm run db:seed
npm start                 # http://localhost:3000
```

개발 중에는 `npm run dev` 로 실행하면 파일을 저장할 때마다 서버가 자동으로 다시 시작됩니다.

## 환경변수

| 이름 | 설명 | 예시 |
|---|---|---|
| `PORT` | 서버 포트 | `3000` |
| `NODE_ENV` | 실행 환경 (`development` / `production` / `test`) | `production` |
| `SESSION_SECRET` | 세션 쿠키 서명 비밀키. 운영 환경에서는 필수 | 임의의 긴 문자열 |
| `DB_PATH` | SQLite DB 파일 경로 | `./data/app.db` |
| `SEED_ADMIN_PASSWORD` | 시드 관리자 계정 비밀번호 (8자 이상) | — |
| `SEED_STUDENT_PASSWORD` | 시드 학생 계정 비밀번호 (8자 이상) | — |

비밀번호·비밀키는 저장소에 올리지 않습니다. `.env` 는 `.gitignore` 에 포함되어 있습니다.

## DB 초기화·예시 데이터

SQLite를 사용하므로 별도 DB 서버 설치가 필요 없습니다. DB 파일은 `.env`의 `DB_PATH`(기본 `./data/app.db`)에 만들어집니다.

```bash
npm run db:init   # 테이블 생성 (src/db/migrations/*.sql 을 순서대로 한 번씩 적용)
npm run db:seed   # 예시 데이터 입력 (기존 데이터는 모두 지우고 다시 만듦)
npm run db:backup # DB 백업 → data/backups/ (최근 7개 유지)
```

`db:seed` 실행 전 `.env`에 `SEED_ADMIN_PASSWORD`, `SEED_STUDENT_PASSWORD`를 설정해야 합니다.

| 예시 데이터 | 내용 |
|---|---|
| 계정 | 관리자 `admin@example.com`, 학생 `student1@example.com`, `student2@example.com` |
| 스터디룸 | 활성 3개, 비활성 1개 |
| 예약 | 대기·승인·취소·완료·거절 상태 예시 8건과 상태 이력 (날짜는 시드 실행일 기준) |

시연용으로 넣어 둔 예약:
- 내일 세미나실 A의 '캡스톤 회의'(13:00–15:00)와 '프로젝트 회의'(12:00–13:30)는 시간이 겹치는 대기 신청입니다. 하나를 승인하면 다른 하나가 자동 거절됩니다.
- 어제 그룹스터디룸 C의 '면접 스터디'는 이미 시작된 승인 예약이라 관리자가 '이용 완료' 처리할 수 있습니다.

## 배포 (JCloud)

**서비스 주소: http://s.jedutools.io:44199**

pm2 로 서버 프로세스를 관리합니다. 최초 설치 방법과 문제 해결은 [docs/06-deploy.md](docs/06-deploy.md) 에 정리했습니다.

```bash
pm2 start ecosystem.config.js   # 최초 실행
bash scripts/deploy.sh          # 이후 코드 업데이트 (pull → 설치 → 마이그레이션 → 재시작 → 확인)
```

## 테스트 실행

```bash
npm test               # 전체 테스트
npm run test:coverage  # 커버리지 포함
npm run lint           # ESLint 코드 검사
```

GitHub에 push 하면 GitHub Actions 가 Node.js 22·24 에서 린트와 테스트를 자동으로 실행합니다 (`.github/workflows/ci.yml`).

테스트는 실제 DB 파일을 건드리지 않고, 테스트마다 새 메모리 DB(`:memory:`)를 만들어 실행합니다.

| 테스트 파일 | 검증 내용 |
|---|---|
| `tests/auth.signup.test.js` | 회원가입, 비밀번호 해시 저장, 이메일 중복 거절, 관리자 가입 차단, 입력 오류 |
| `tests/auth.login.test.js` | 로그인 성공·실패, 로그아웃, 비로그인 접근 거절, DB 세션 저장 |
| `tests/rooms.admin.test.js` | 스터디룸 등록·수정, 학생의 관리자 기능 접근 거절, 이름 중복, 정원 축소 제한 |
| `tests/rooms.deactivate.test.js` | 비활성화 시 대기 신청 자동 거절, 승인 예약이 있으면 거절, **중간 실패 시 전체 롤백** |
| `tests/rooms.schedule.test.js` | 날짜별 예약 현황, 다른 학생 정보 숨김, 날짜 형식 오류 |
| `tests/reservation-rules.test.js` | 상태 전이표 전체 조합, 시간 규칙, 시간 겹침 판단 (단위 테스트) |
| `tests/reservations.create.test.js` | 신청 규칙 R1-1 ~ R1-7, **같은 신청 동시 2회 전송 시 1건만 저장** |
| `tests/reservations.cancel.test.js` | 본인만 취소, 시작 후 취소 불가, 종료 상태 변경 불가, 중복 취소 |
| `tests/reservations.approve.test.js` | 관리자만 승인, 겹치는 신청 자동 거절, **자동 거절 중 실패 시 승인까지 롤백** |
| `tests/reservations.reject-complete.test.js` | 거절 사유 필수, 이용 완료 조건, 완료 후 변경 불가 |
| `tests/reservations.view-update.test.js` | 내 예약·전체 목록 권한, 상세 접근 제한, 승인 대기 중에만 수정 |
| `tests/auth.password.test.js` | 비밀번호 변경, 현재 비밀번호 확인, **다른 기기 로그인 해제** |
| `tests/login-limiter.test.js` | 로그인 연속 실패 제한 (429), 기간 만료·성공 시 초기화 |
| `tests/security-headers.test.js` | CSP 등 보안 헤더, 서버 종류 숨김 |
| `tests/session-store.test.js` | DB 세션 저장소 (만료, 갱신, 정리) |
| `tests/health.test.js` | 상태 확인 API, DB 오류 시 503 |
| `tests/request-logger.test.js` | API 요청 기록 (사용자 ID, 비밀번호 미기록, 화면 파일 제외) |
| `tests/static.test.js` | 화면 파일·아이콘 제공, 없는 화면 주소 404 안내 페이지 |
| `tests/error-handler.test.js` | 공통 에러 응답 형식 (409·500·400·413·404) |
| `tests/validate.test.js`, `tests/time.test.js`, `tests/config.test.js` | 입력값 검사, 한국 시간 계산, 환경변수 설정 (단위 테스트) |
