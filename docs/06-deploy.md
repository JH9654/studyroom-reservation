# 06. JCloud 배포

## 현재 배포 정보

| 항목 | 값 |
|---|---|
| 서비스 주소 | http://s.jedutools.io:44199 |
| 인스턴스 | JCloud `micro` (vCPU 2, RAM 2GB, 디스크 10GB), Ubuntu 24.04 |
| 실행 환경 | Node.js 22, pm2 (재부팅 시 자동 실행 등록) |
| 포트 포워딩 | 공인 `44199` → 내부 `3000` (서비스), 공인 `14199` → 내부 `7777` (SSH) |

테스트 계정 비밀번호는 저장소에 두지 않고 LMS 제출란에 적는다.

SSH 접속 (키 파일은 저장소에 올리지 않음):

```bash
ssh -i <키파일>.pem -p 14199 ubuntu@s.jedutools.io
```

## 구성

```
외부 브라우저 ──HTTP──▶ JCloud 인스턴스 (Ubuntu)
                         └─ pm2 ─ Node.js (Express) ─ 화면(public) + API(/api)
                                                    └─ SQLite 파일 (data/app.db)
```

- 화면과 API를 **같은 서버·같은 주소**에서 제공한다. 화면은 `/api/...` 상대 경로로 호출하므로 localhost 가 아닌 배포 주소의 API를 그대로 호출한다.
- 서버는 `0.0.0.0` 에서 열려 외부에서 접속할 수 있다.
- pm2 가 프로세스를 관리해 오류로 종료되거나 인스턴스가 재부팅되어도 다시 실행된다.

## 최초 설치 (한 번만)

### 1. Node.js 설치

```bash
sudo apt update
sudo apt install -y git curl build-essential python3   # bcrypt·better-sqlite3 빌드 대비
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v22.x
sudo npm install -g pm2
```

### 2. 코드 받기와 설정

```bash
git clone https://github.com/JH9654/studyroom-reservation.git
cd studyroom-reservation
npm ci --omit=dev
cp .env.example .env
nano .env
```

`.env` 운영 값:

| 이름 | 값 |
|---|---|
| `PORT` | JCloud 에서 외부로 열린 포트에 연결된 내부 포트 |
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | `openssl rand -hex 32` 로 만든 값 |
| `DB_PATH` | `./data/app.db` |
| `SEED_ADMIN_PASSWORD`, `SEED_STUDENT_PASSWORD` | 채점용 테스트 계정 비밀번호 (LMS 에만 제출) |

### 3. DB 초기화와 실행

```bash
npm run db:init
npm run db:seed
pm2 start ecosystem.config.js
pm2 save
pm2 startup        # 출력되는 sudo 명령을 그대로 한 번 실행 → 재부팅 후 자동 실행
```

### 4. 확인

```bash
curl http://localhost:3000/api/health     # {"ok":true,"db":"ok","uptimeSec":...}  DB 오류면 503
pm2 status                                 # studyroom 이 online
pm2 logs studyroom --lines 50              # 오류 로그 확인
```

그다음 **다른 컴퓨터(또는 휴대폰 데이터망)** 의 브라우저에서 배포 주소로 접속해 로그인 → 예약 신청 → 관리자 승인까지 확인한다.

## 코드 업데이트

로컬에서 커밋·푸시한 뒤 서버에서:

```bash
cd ~/studyroom-reservation
bash scripts/deploy.sh
```

`git pull` → 의존성 설치 → **DB 백업** → 마이그레이션 → pm2 재시작 → 상태 확인을 순서대로 실행한다. 기존 DB 데이터는 유지된다.

## DB 백업과 복구

```bash
npm run db:backup        # data/backups/app-YYYYMMDD-HHmmss.db (최근 7개 유지, BACKUP_KEEP 로 변경)
```

배포할 때마다 자동으로 백업된다. 복구는 서버를 멈추고 백업 파일을 DB 위치로 복사한다.

```bash
pm2 stop studyroom
cp data/backups/app-20261217-120000.db data/app.db
rm -f data/app.db-wal data/app.db-shm
pm2 start studyroom
```

## 자주 생기는 문제

| 증상 | 원인과 해결 |
|---|---|
| 서버에서 `curl` 은 되는데 외부에서 접속 안 됨 | JCloud 포트 포워딩·보안 그룹에서 해당 포트가 열려 있는지 확인 |
| `SESSION_SECRET 환경변수가 필요합니다` | `.env` 에 `SESSION_SECRET` 설정 |
| `npm ci` 중 bcrypt / better-sqlite3 빌드 오류 | `build-essential`, `python3` 설치 후 다시 실행 |
| 로그인 후 바로 로그아웃됨 | 브라우저 쿠키 차단 여부 확인. 서버 시간이 크게 틀렸는지 `date` 확인 |
