# Database runbook

Status of the 15-point checklist, what is enforced where, and what only you can do.

| # | Item | Where it lives | Proven by |
|---|------|----------------|-----------|
| 1 | Row level security | migration `…000004_enable_row_level_security` | `verify.sql`, `behavior-test.sql` |
| 2 | Daily backups | `scripts/db-backup.sh` + Supabase backups (**you enable**) | restore test |
| 3 | Indexes on searched columns | migration `…000002` (trigram + every foreign key) | `verify.sql` |
| 4 | created_at / updated_at everywhere | migration `…000001` (+ trigger keeps updated_at honest) | `verify.sql`, `behavior-test.sql` |
| 5 | Soft deletes | migration `…000001` + `SoftDeletes` on the models | `behavior-test.sql` |
| 6 | Required fields | NOT NULL + CHECK constraints, migration `…000001` | `behavior-test.sql` |
| 7 | Unique emails | unique index on `lower(email)` + `NormalizeEmail` middleware | `behavior-test.sql` |
| 8 | Foreign keys | existing + two missing ones added | `verify.sql` |
| 9 | No admin keys in the frontend | `scripts/check-no-secrets-in-frontend.sh` (runs in CI) | planted-key test |
| 10 | Separate dev and live | two projects (**you create**); `prohibitDestructiveCommands` in production | — |
| 11 | Migrations in the repo | `backend/database/migrations` | CI runs them on Postgres |
| 12 | Connection limits | `config/database.php` (pooler), `database/ops/connection-limits.sql` | limit test |
| 13 | Audit log | migration `…000003`, `SetAuditActor` middleware | `behavior-test.sql` |
| 14 | Seed data | `DatabaseSeeder` / `DemoDataSeeder` (refuses production) | seeded on Postgres |
| 15 | Tested restore | `scripts/db-restore-test.sh` | run, and run against a bad backup |

## Things only you can do
1. **Create two Supabase projects**: `paabazaa-dev` and `paabazaa-live`. Never share passwords between them.
2. **Backups**: Dashboard → Database → Backups. Daily backups need a paid plan; check your plan. Also run `scripts/db-backup.sh` from a machine you control, and keep the files off GitHub (this repo is public).
3. **Live restore drill**: restore a live backup into the *dev* project (or a local Postgres), never over live: `scripts/db-restore-test.sh backup.dump`.
4. **Connection limits**: edit the role name in `database/ops/connection-limits.sql`, then run it once per project.
5. Put the secrets only in the server's environment: `DB_*` (backend) and `NEXT_PUBLIC_API_URL` (frontend). Never put the Supabase `service_role` key anywhere in `frontend/`.

## Environment variables (Supabase)
```
DB_CONNECTION=pgsql
DB_HOST=<pooler host>      DB_PORT=6543       # transaction pooler, for the running app
DB_POOLED=true
DB_SSLMODE=require
DB_DIRECT_HOST=<direct or session-mode host>  DB_DIRECT_PORT=5432   # for migrations
```
Run migrations with `php artisan migrate --database=pgsql_direct --force`.

## Behaviour to know about
- **Soft deletes do not cascade.** Soft-deleting a course leaves its modules and enrollments in place.
- **Emails of deleted users stay reserved**, so a deleted account's address cannot be re-registered.
- **Every authenticated API request is a transaction** (needed so the audit log names the right user, even through a pooler).
- **Search is case-sensitive on Postgres** (`LIKE`). Switching those queries to `ILIKE` fixes it; the trigram indexes serve both.
- **RLS has no policies on purpose.** Only Laravel talks to the database. If the browser ever talks to Supabase directly, write policies first.
- The audit log is append-only. Erasing a person's data on request needs a deliberate, documented exception.

## Checks
```
psql "$DATABASE_URL" -f backend/database/ops/verify.sql           # any environment, read-only
psql "$DEV_DATABASE_URL" -f backend/database/ops/behavior-test.sql # dev only; rolls back
```
