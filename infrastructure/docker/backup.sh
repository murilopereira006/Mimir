#!/bin/sh
# Database dumps (7 daily, 4 weekly, 6 monthly) and a copy of the book files. `once` or `daily`.
set -eu
umask 077
# The password file is read here so it is not in the environment of the container.
printf '%s:*:%s:%s:%s\n' "$PGHOST" "$PGDATABASE" "$PGUSER" "$(cat /run/secrets/db_password)" > "$PGPASSFILE"

keep() { # folder, how many
  ls -1t "$1" | tail -n "+$(($2 + 1))" | while read -r old; do rm -f "$1/$old"; done
}

backup() {
  name="mimir-$(date -u +%Y%m%dT%H%M%SZ).dump"
  mkdir -p /backups/daily /backups/weekly /backups/monthly /backups/blobs
  pg_dump -Fc -f "/backups/daily/$name.tmp"
  pg_restore -l "/backups/daily/$name.tmp" > /dev/null
  mv "/backups/daily/$name.tmp" "/backups/daily/$name"
  [ "$(date -u +%u)" = 7 ] && cp "/backups/daily/$name" /backups/weekly/
  [ "$(date -u +%d)" = 01 ] && cp "/backups/daily/$name" /backups/monthly/
  keep /backups/daily 7
  keep /backups/weekly 4
  keep /backups/monthly 6
  # Files are addressed by content and never change: only new ones are copied.
  (cd /blobs && find . -type f ! -name '*.tmp') | while read -r file; do
    [ -f "/backups/blobs/$file" ] && continue
    mkdir -p "/backups/blobs/$(dirname "$file")"
    cp "/blobs/$file" "/backups/blobs/$file"
  done
  date -u > /heartbeat/backup
  chmod 644 /heartbeat/backup
  echo "Backup $name done."
}

if [ "${1:-daily}" = once ]; then
  backup
else
  while true; do
    backup || echo "Backup failed." >&2
    sleep 86400
  done
fi
