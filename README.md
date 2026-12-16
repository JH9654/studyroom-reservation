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

(작성 예정)

## 테스트 실행

(작성 예정)
