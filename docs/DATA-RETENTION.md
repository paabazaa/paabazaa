# Data retention and account deletion

Enforced by `php artisan privacy:purge` (scheduled daily at 02:30; needs the Laravel scheduler running: `* * * * * php artisan schedule:run`) and the PostgreSQL functions in migration `2026_12_27_000001_privacy_controls`. Tested by `backend/database/ops/privacy-test.sql` (22 checks).

| Data | Period | How |
|---|---|---|
| Accounts, profiles, enrolments, progress, submissions, grades, certificates | While the account is open. **No automatic deletion** (educational records are not removed indiscriminately). | Anonymised when the owner deletes the account |
| Sign-ups never verified by email | 30 days, then erased | `privacy_unverified_users(30)` then `erase_user` |
| API tokens | 1 day (30 days "remember me"); expired tokens deleted 7 days later | `privacy_purge_expired` |
| Web sessions table | 30 days idle | same |
| Password-reset links | 1 day | same |
| Contact messages (incl. IP address) | 12 months | same |
| Audit log | 24 months. Recent rows stay append-only; only rows older than 24 months can be deleted. Names and emails of users are not written to it. Rows written before this change may contain them until they expire. | trigger + purge |
| Application error logs | 14 days (`LOG_STACK=daily`, `LOG_DAILY_DAYS=14`) | Laravel |
| Database backups | 14 days (`KEEP_DAYS` in `scripts/db-backup.sh`) | script |
| AI requests and answers | Not stored by this application. Provider retention is outside our control. | n/a |
| Uploaded files | Profile photos: deleted with the account or when replaced. Lesson resources are links only (no uploaded files exist in the code). | `ProfilePhotos::delete` |
| Payment records | Kept (legal duty). No payments exist while courses are free. | not touched |

## What "delete my account" does (`DELETE /api/auth/account`, `erase_user()`)
Needs login, the password and the word DELETE; refused for administrators and for instructors with published or pending courses. Removes: name, email, photo, all profile fields, guardian details, notifications, lesson notes, saved courses, financial-aid applications, sessions, tokens, reset links, contact messages from that email. Keeps (anonymised as "Deleted user", sign-in impossible): the account row, enrolments, attempts and grades, reviews, forum posts, peer reviews. Keeps unchanged: **issued certificates** (name, course, date; needed for verification) and **payments**. Backups may hold the old data up to 14 days.

## Open decisions
- Inactive accounts are never expired automatically. Decide whether to add a rule (for example 3 years without sign-in).
- Certificate revocation on request is manual.
- Reviews and forum posts stay after deletion (anonymised). Change `erase_user()` if you prefer to delete them.
