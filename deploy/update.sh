#!/usr/bin/env bash
# Pull the latest code, rebuild and restart. Run on the VPS from the app folder: bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
npm ci
npm run build
pm2 reload ecosystem.config.cjs --update-env
pm2 save
echo "Updated and restarted."
