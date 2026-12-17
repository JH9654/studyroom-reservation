# 09. 제출 체크리스트

마감: **2026-12-18 (금) 23:59**

## 저장소

- [x] README: 소개, 기술, 설치·실행, 환경변수, DB 초기화·시드, 테스트 명령
- [x] 배포 정보: 서비스 주소, 확인 순서 (`docs/06-deploy.md`, README)
- [x] 보고서 PDF: `docs/report.pdf` (원문 `docs/report.md`, 다시 만들기 `npm run report`)
- [x] 테스트 시나리오: `docs/07-test-scenarios.md`
- [x] 비밀번호·비밀키·토큰이 저장소에 없음 (`.env`, `*.local.txt`, 키 파일은 `.gitignore`)
- [ ] 마지막 커밋을 push 하고 GitHub에서 최신 커밋이 보이는지 확인

## 배포

- [x] `http://s.jedutools.io:44199` 외부 접속 (PC, 휴대폰)
- [ ] 제출 직전 `bash scripts/deploy.sh` 로 최신 코드 반영
- [ ] 녹화·점검이 끝나면 `npm run db:seed` 로 시연 데이터 초기화
- [ ] 마감 후 채점 기간 동안 JCloud 인스턴스를 끄지 않기

## 데모 영상

- [ ] `docs/08-demo-script.md` 대로 1–3분 녹화
- [ ] YouTube 일부 공개 또는 Google Drive 링크 공유, 로그아웃 창에서 열리는지 확인

## LMS 제출란

비밀번호는 저장소에 넣지 않고 **LMS 제출란에만** 적는다.

| 항목 | 값 |
|---|---|
| 이름 | 박준호 |
| 학번 | 202212941 |
| GitHub 주소 | https://github.com/JH9654/studyroom-reservation |
| 제출 커밋 SHA | 마지막 push 후 `git rev-parse HEAD` 결과 |
| JCloud 주소 | http://s.jedutools.io:44199 |
| 관리자 계정 | `admin@example.com` / (배포 서버 `.env` 의 관리자 비밀번호) |
| 학생 계정 | `student1@example.com`, `student2@example.com` / (배포 서버 `.env` 의 학생 비밀번호) |
| 확인 순서 | 학생 로그인 → 내일 날짜로 예약 신청 → 관리자 로그인(다른 브라우저) → 승인 대기에서 승인·거절 → 학생 "내 예약"에서 결과·이력 확인 |
| 데모 영상 | (영상 링크) |

## 커밋 기록 (추가 점수)

보고서 05절 또는 LMS에 다음을 적고, 커밋 기록 링크를 첨부한다.

- 저장소: https://github.com/JH9654/studyroom-reservation
- 커밋 기록: https://github.com/JH9654/studyroom-reservation/commits/main
- 본인 커밋 수: `git rev-list --count --author="JH9654" HEAD`
