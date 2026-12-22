#!/usr/bin/env bash
# Daily backup of your results, recordings and generated tests (the data/ folder). Keeps the last 14 days.
# Added to cron in DEPLOY.md: 30 3 * * * bash /home/ielts/app/deploy/backup.sh
set -euo pipefail
APP="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${BACKUP_DIR:-$HOME/backups}"
mkdir -p "$DEST"
tar -czf "$DEST/ielts-data-$(date +%F).tar.gz" -C "$APP" data
find "$DEST" -name 'ielts-data-*.tar.gz' -mtime +14 -delete
