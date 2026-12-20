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

## Coursera-style structure

Coursera's real database is not public, so this models Coursera's public product features. Every new table has timestamps, row level security, foreign keys and indexes, and (where user-facing) soft deletes and audit triggers like the rest.

| Coursera feature | Tables / columns |
|---|---|
| Partner universities and companies | `organizations`, `courses.organization_id`, `learning_paths.organization_id` |
| Several instructors per course | `course_instructors` (lead / co-instructor; the creator is added as lead by a trigger) |
| Skills you gain, skill search | `skills`, `course_skills` |
| Course languages and subtitles | `courses.language_code`, `courses.subtitle_languages` |
| Cohort sessions with start dates | `course_sessions`, `enrollments.course_session_id` |
| Audit (free) vs verified (paid, certificate) | `enrollments.enrollment_mode`, `courses.allow_audit` |
| Graded, weighted, due assessments | `assessments.is_graded / weight (0-100) / due_at`, `enrollments.final_grade` |
| Peer-graded assignments | `peer_reviews` (a learner cannot review their own work; one review per reviewer per attempt) |
| More lesson and assessment types | discussion, lab; peer_assignment, programming |
| Save for later / wishlist | `course_saves` |
| Notes on a video | `lesson_notes` |
| Financial aid | `financial_aid_applications` (one open application per learner per course) |
| Coursera for Business teams | `teams`, `team_members`, `team_courses` |
| Specialization / Professional Certificate / Degree | `learning_paths.kind` |
| Fast "most popular / top rated" lists | `courses.cached_rating_avg / cached_rating_count / cached_enrollment_count`, kept correct by database triggers (not writable from the app) |

Migrations `2026_12_17_000001` and `000002`. Roll back with `php artisan migrate:rollback --step=2` (after the earlier four: `--step=6`).

## Everything is free for now

All courses are free and open. Prices and payments are switched off by `PAYMENTS_ENABLED` (default false, `backend/config/platform.php`):
- Courses are always saved as free with price 0 (a model rule), and no price fields are sent by the API.
- The checkout, subscription and coupon routes answer 403.
- Migration `2026_12_17_000003` set every existing course to free; old payment records are untouched.

## Student ID

Everyone who registers gets a permanent, unique student ID such as `STU-000042` (`users.student_number`), set automatically by the database when the account is created and never changeable. It is returned by the register and `/auth/me` endpoints and shown on the student's dashboard. It is deliberately not part of the certificate. Migration `2026_12_20_000001`.

## Automatic certificates

A certificate is issued by the platform with no manual step once a learner has finished every required lesson and passed every published quiz, exam, assignment and project (`Enrollment::requirementsMet()`). It is checked each time a lesson is completed or an assessment is submitted or graded. A learner is notified (`certificate_issued`). An hourly job, `php artisan certificates:issue-eligible` (add `--dry-run` to preview), catches anyone missed, for example after an instructor grades later. A course with nothing to complete never completes by itself, and two simultaneous requests cannot issue two certificates.

## Grading standard for certificates

A certificate needs all of: every required lesson done, every required quiz, exam, assignment and project passed, peer-reviewed assignments completed (graded by the average of 3 classmates' scores, `PEER_REVIEWS_REQUIRED`), and the **overall grade** meeting the course's pass mark. The overall grade is the best attempt at each graded assessment, weighted by `assessments.weight` (equal weights if none are set).

| Overall grade | Result |
|---|---|
| 90-100% (or the course's pass mark if higher) | Distinction, certificate issued |
| pass mark (`courses.passing_score`, 80% by default) to 89% | Pass, certificate issued |
| 70% to just under the pass mark | Per course (`courses.conditional_pass_policy`): `reassessment` (no certificate yet) or `conditional_pass` (certificate issued) |
| below 70% | Not passed |

The grade and band (`distinction`, `pass`, `conditional_pass`) are saved on the enrollment and the certificate (`certificates.final_grade`, `grade_band`) but are not printed on the certificate. Migration `2026_12_21_000001`; new assessments default to an 80% pass mark (existing ones keep theirs).

## Two certificates per learner

Every learner can receive two certificates for a course:

1. **Certificate of Completion** (`completion_certificates`, number `COMP-…`): shows the **raw score** (points earned out of points available), the **overall grade %** and the result (`distinction`, `pass`, `conditional`, `not_passed`), plus a per-assessment breakdown. It is issued as soon as all required lessons are done and every published assessment has been marked at least once, whether or not the learner passed. It is refreshed with their best scores each time `Enrollment::completeIfEligible()` runs. One per learner per course (partial unique index).
2. **Certificate** (`certificates`, number `CERT-…`): the existing "satisfied" certificate, issued only when every requirement and the overall passing grade are met. Unchanged.

API: `GET /api/completion-certificates` and `GET /api/completion-certificates/{id}` (owner or admin only).
