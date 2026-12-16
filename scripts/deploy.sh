#!/usr/bin/env bash
# JCloud 서버에서 최신 코드로 업데이트한다. (최초 설치는 docs/06-deploy.md 참고)
# 사용법: bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

echo "[deploy] 1/5 최신 코드 받기"
git pull --ff-only

echo "[deploy] 2/5 의존성 설치 (운영용만)"
npm ci --omit=dev

echo "[deploy] 3/5 DB 마이그레이션"
npm run db:init

echo "[deploy] 4/5 서버 재시작"
pm2 startOrReload ecosystem.config.js --update-env
pm2 save

echo "[deploy] 5/5 동작 확인"
PORT=$(grep -E '^PORT=' .env | cut -d= -f2 || true)
sleep 2
curl -fsS "http://localhost:${PORT:-3000}/api/health" && echo "  → 배포 완료"
