#!/usr/bin/env bash
# Proves a backup works: restores it into a brand-new scratch database, then checks that every table
# has the same rows as the original and that the safety features (RLS, audit log, indexes) came back.
#
#   SOURCE_DATABASE_URL=...   the database the backup came from (read-only here)
#   RESTORE_ADMIN_URL=...     an admin connection to a SCRATCH server (database "postgres").
#                             Never the live server: a new restore_test_* database is created and dropped.
#   scripts/db-restore-test.sh path/to/backup.dump
#
# Exit code 0 = the restore is proven. Anything else = do not trust this backup.
set -euo pipefail

DUMP="${1:?Usage: db-restore-test.sh path/to/backup.dump}"
: "${SOURCE_DATABASE_URL:?}" "${RESTORE_ADMIN_URL:?}"
HERE="$(cd "$(dirname "$0")" && pwd)"

host_of() { printf '%s' "$1" | sed -E 's#^[a-z]+://([^@]*@)?([^/:?]+)(:([0-9]+))?.*#\2:\4#'; }
if [ "$(host_of "$SOURCE_DATABASE_URL")" = "$(host_of "$RESTORE_ADMIN_URL")" ] && [ "${ALLOW_SAME_SERVER:-}" != "1" ]; then
  echo "REFUSED: RESTORE_ADMIN_URL points at the same server as SOURCE_DATABASE_URL." >&2
  echo "Restore tests belong on a scratch server. (Set ALLOW_SAME_SERVER=1 only on a throwaway dev server.)" >&2
  exit 2
fi

SCRATCH="restore_test_$(date -u +%Y%m%d%H%M%S)"
# Same credentials and server as the admin URL, different database name.
SCRATCH_URL="$(printf '%s' "$RESTORE_ADMIN_URL" | sed -E "s#/[^/?]*(\?|\$)#/$SCRATCH\1#")"
cleanup() { psql "$RESTORE_ADMIN_URL" -q -c "drop database if exists $SCRATCH" >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "1/4 creating scratch database $SCRATCH"
psql "$RESTORE_ADMIN_URL" -q -v ON_ERROR_STOP=1 -c "create database $SCRATCH"

echo "2/4 restoring $DUMP"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$SCRATCH_URL" "$DUMP"

echo "3/4 comparing every table with the original (row count + content checksum)"
TABLES=$(psql "$SOURCE_DATABASE_URL" -Atc "select tablename from pg_tables where schemaname='public' order by 1")
FAILED=0
for t in $TABLES; do
  Q="select count(*) || ' rows, ' || md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from public.\"$t\" x"
  A=$(psql "$SOURCE_DATABASE_URL" -Atc "$Q")
  B=$(psql "$SCRATCH_URL" -Atc "$Q")
  if [ "$A" = "$B" ]; then printf '  same   %-28s %s\n' "$t" "${A%%,*}"; else printf '  DIFFER %-28s original: %s | restored: %s\n' "$t" "$A" "$B"; FAILED=1; fi
done

echo "4/4 checking RLS, audit log, indexes and constraints came back"
RESULT=$(psql "$SCRATCH_URL" -At -F '|' -v ON_ERROR_STOP=1 -f "$HERE/../backend/database/ops/verify.sql")
echo "$RESULT" | awk -F'|' 'NF>=3 {printf "  %s %s\n", $3, $2}'
echo "$RESULT" | grep -q '|FAIL|' && FAILED=1

if [ "$FAILED" -eq 0 ]; then echo "RESTORE PROVEN: all tables identical, protections intact."; else echo "RESTORE FAILED: see lines above." >&2; exit 1; fi
