#!/usr/bin/env bash
# JCloud 서버에서 최신 코드로 업데이트한다. (최초 설치는 docs/06-deploy.md 참고)
# 사용법: bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

echo "[deploy] 1/6 최신 코드 받기"
git pull --ff-only

echo "[deploy] 2/6 의존성 설치 (운영용만)"
npm ci --omit=dev

echo "[deploy] 3/6 DB 백업 (마이그레이션 실패에 대비)"
npm run db:backup

echo "[deploy] 4/6 DB 마이그레이션"
npm run db:init

echo "[deploy] 5/6 서버 재시작"
pm2 startOrReload ecosystem.config.js --update-env
pm2 save

echo "[deploy] 6/6 동작 확인"
PORT=$(grep -E '^PORT=' .env | cut -d= -f2 || true)
sleep 2
curl -fsS "http://localhost:${PORT:-3000}/api/health" && echo "  → 배포 완료"
