#!/bin/sh
# Restores the newest (or the named) dump and the book files into this compose project.
#   ./restore.sh [daily/mimir-....dump]
# The database is replaced. Devices notice the new epoch and send back what the backup lacks.
set -eu
cd "$(dirname "$0")"
compose="docker compose ${COMPOSE_ARGS:-}"
dump="${1:-}"

$compose up -d --wait postgres
$compose stop api backup 2>/dev/null || true

in_backup() { $compose run --rm --no-deps -T restore "$1"; }
[ -n "$dump" ] || dump="daily/$(in_backup 'ls -1t /backups/daily | head -n 1' | tr -d '\r')"
echo "Restoring $dump"
in_backup "cat /backups/$dump" |
  $compose exec -T postgres pg_restore -U mimir -d mimir --clean --if-exists --no-owner --exit-on-error
$compose exec -T postgres psql -U mimir -d mimir -q -v ON_ERROR_STOP=1 \
  -c "UPDATE meta SET value = gen_random_uuid()::text WHERE key = 'epoch'"

# The files belong to the user the API runs as.
in_backup 'if [ -d /backups/blobs ]; then cp -R /backups/blobs/. /restore/; fi; chown -R 1000:1000 /restore; chmod -R u=rwX,go=rX /restore'

$compose up -d
