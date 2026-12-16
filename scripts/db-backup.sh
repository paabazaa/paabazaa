#!/usr/bin/env bash
# Takes a full, restorable backup of the database (schema + data + triggers + audit log).
#   SOURCE_DATABASE_URL=postgresql://... scripts/db-backup.sh [output-dir]
# Run it daily from cron on a machine you control (example below). Keep the output OFF GitHub:
# the dump holds every user's personal data, and this repository is public.
#
#   0 2 * * *  SOURCE_DATABASE_URL=... /path/to/scripts/db-backup.sh /var/backups/paabazaa
#
# Supabase Pro/Team also keeps its own daily backups (Dashboard > Database > Backups). This script is
# the second copy that you hold yourself, so losing the Supabase project does not lose the data.
set -euo pipefail

: "${SOURCE_DATABASE_URL:?Set SOURCE_DATABASE_URL (use the DIRECT connection, not the transaction pooler)}"
OUT_DIR="${1:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$OUT_DIR"
umask 077
FILE="$OUT_DIR/paabazaa-$(date -u +%Y%m%dT%H%M%SZ).dump"

# Custom format: compressed, and pg_restore can pick parts out of it.
pg_dump --format=custom --no-owner --no-privileges --dbname="$SOURCE_DATABASE_URL" --file="$FILE.partial"

# A backup you have not read back is not a backup: make sure pg_restore can list it.
pg_restore --list "$FILE.partial" > /dev/null
mv "$FILE.partial" "$FILE"
echo "backup ok: $FILE ($(du -h "$FILE" | cut -f1))"

find "$OUT_DIR" -name 'paabazaa-*.dump' -mtime +"$KEEP_DAYS" -delete
