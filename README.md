# 학과 스터디룸 예약 서비스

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

## 설치·실행

(작성 예정)

## 환경변수

(작성 예정)

## DB 초기화·예시 데이터

SQLite를 사용하므로 별도 DB 서버 설치가 필요 없습니다. DB 파일은 `.env`의 `DB_PATH`(기본 `./data/app.db`)에 만들어집니다.

```bash
npm run db:init   # 테이블 생성 (src/db/migrations/*.sql 을 순서대로 한 번씩 적용)
npm run db:seed   # 예시 데이터 입력 (기존 데이터는 모두 지우고 다시 만듦)
```

`db:seed` 실행 전 `.env`에 `SEED_ADMIN_PASSWORD`, `SEED_STUDENT_PASSWORD`를 설정해야 합니다.

| 예시 데이터 | 내용 |
|---|---|
| 계정 | 관리자 `admin@example.com`, 학생 `student1@example.com`, `student2@example.com` |
| 스터디룸 | 활성 3개, 비활성 1개 |
| 예약 | 대기·승인·취소·완료·거절 상태 예시 6건과 상태 이력 |

## 테스트 실행

(작성 예정)
