# Security remediation report

Scope: remediation of the existing platform after the 14-category audit. No rebuild; targeted changes only.

**Read this first: what was and was not verified.** The sandbox has no Composer packages and no network, so the
Laravel application itself (controllers, middleware, routes) could **not be booted**. Those files are syntax-checked
(`php -l`) and reviewed, and feature tests were written for them (`backend/tests/Feature/Security`) but **have not been
run**. They run in the CI "database" job. Anything marked *Tested* below was run for real; anything marked *Written, not run*
was not. Nothing was tested against live Stripe or Paystack.

## Test evidence (run here)

| Check | Result |
|---|---|
| Unit tests (webhook signatures, TOTP, HTML sanitizer), PHPUnit stand-in runner | 16 passed, 181 assertions; mutation check made 3 fail as expected |
| Browser XSS test (headless Chrome, 43 payloads x frontend and backend sanitizer) | passed; with sanitizer disabled 36 failures |
| PostgreSQL: all 38 migrations apply, new migration rolls back and re-applies | ok |
| `behavior-test.sql` (bad data refused, audit log, RLS) | 56 of 56 |
| `verify.sql` | 0 failures |
| Coupon concurrency (30 parallel users, limit 3; 1 user x 15 parallel) | exactly 3 and exactly 1 redeemed; with the trigger removed it failed (30 redeemed) |
| Route audit script (`backend/scripts/audit-routes.php`) | passes; mutation checks (admin.mfa removed, unreviewed public POST added) fail as expected |
| Frontend secret scan, link check (50 pages, 148 links) | ok, 0 broken |
| Frontend type-check | no errors in new code; a few errors remain that come from the stub typings or were there before |
| Laravel feature tests, live Stripe/Paystack | **not run** |

## Findings

### 6. Fake payment (Critical)
- **Was:** webhook signature checks commented out; webhook routes behind `auth:sanctum` (so real providers could not call them); no amount check; mock `pi_test_` tokens; coupon recorded only on completion.
- **Root cause:** payment completion trusted the caller.
- **Fix:** `WebhookSignature` (Stripe HMAC-SHA256 with 5-minute replay window, Paystack HMAC-SHA512, constant-time compare, empty secret refuses everything). Webhooks are public and throttled. After the signature, the server asks the provider for the real record (`PaymentGateway`) and requires status, amount, currency and our reference to match before `completePayment`. A mismatch marks the payment failed. Completed payments cannot be flipped by later events. Checkout creates the payment at the server-calculated price; no mock tokens remain. DB check: a completed payment must carry a provider transaction id.
- **Files:** `Services/WebhookSignature.php`, `Services/PaymentGateway.php`, `PaymentController.php`, `routes/api.php`, migration `2026_12_26_000001`.
- **Tested:** signature logic (unit, mutation-checked); DB constraint (psql). **Written, not run:** `PaymentWebhookTest`. **Not tested:** real provider calls.
- **Remaining:** needs real test-mode keys and an end-to-end test with Stripe/Paystack sandboxes before enabling payments. Payments stay off (`PAYMENTS_ENABLED=false`, all courses free) so this path is not live.

### 7. Coupon abuse (High)
- **Root cause:** limits checked in PHP, recorded late, no lock.
- **Fix:** coupon is reserved at checkout inside a transaction with a row lock (`Coupon::redeem`), released on failure/cancel/stale (`payments:release-stale`, hourly). A database trigger enforces total and per-user limits even under concurrency; CHECK constraints (percentage at most 100, used_count not negative, per-user limit positive); one usage per payment. Admin validation caps values.
- **Tested:** real parallel Postgres test (above). **Written, not run:** `CouponRedemptionTest`.
- **Remaining:** the `NOT VALID` constraints do not check rows that already existed; validate them once old data is cleaned.

### 9. Authentication (High)
- **Root cause:** no throttling, enumeration through `exists:users,email`, `verifyEmail` ignored id/hash/signature, tokens never expired, no verification mail at registration, reset link route missing.
- **Fix:** named rate limiters (login per email+IP, per IP, per account per hour; register; password reset; verify; MFA; AI; webhook). Identical login failures (dummy hash for unknown users). Generic forgot-password answer. Signed, hash-checked verification link plus resend. Tokens expire (1 day; 30 days with "remember me"; Sanctum default 7 days). Email change resets verification and revokes other tokens. Password rule: 8+ characters with letters and numbers (breached-password check in production). Reset link points to the frontend; new `/forgot-password` and `/reset-password` pages.
- **Administrator MFA:** TOTP (RFC 6238), secret encrypted at rest, 8 one-time recovery codes (stored hashed), replay of a used code refused atomically. Admin password login gives only a limited token; admin routes need the MFA-verified token (`admin.mfa`). Limited tokens are blocked everywhere else.
- **Files:** `AuthController`, `MfaController`, `Services/Totp.php`, middleware `RestrictLimitedTokens`, `AdminMfa`, `AppServiceProvider`, `config/sanctum.php`, routes, migration, frontend `login`, `forgot-password`, `reset-password`, `lib/api.ts`.
- **Tested:** TOTP against RFC vectors, replay guard (mutation-checked). **Written, not run:** `AuthSecurityTest`, `AdminMfaTest`.
- **Remaining:** unverified users still receive a token at registration (they cannot log in again until verified); the token is kept in `localStorage` (an XSS would expose it, which is why the XSS work matters; moving to httpOnly cookies is a larger change not made here); no per-device session list. **Existing admin tokens no longer work: admins must sign in again and enrol MFA.**

### 11. XSS (High)
- **Root cause:** `dangerouslySetInnerHTML` of lesson content; `href`/iframe `src` from instructor-supplied URLs.
- **Fix:** allow-list sanitizer on save (`HtmlSanitizer`), on read (`Lesson::content` accessor, covers old rows) and in the browser (`sanitizeHtml.ts`); `safeHref` for resource links and media URLs; URL validation `http/https` only on `video_url` and resources; embed ids URL-encoded. Other `dangerouslySetInnerHTML` is JSON-LD only and escapes `<`.
- **Tested:** browser test above (both sanitizers). **Written, not run:** `StoredXssTest`.
- **Remaining:** no full script Content-Security-Policy (needs nonces and a real `next build` to test); only `frame-ancestors`, `object-src`, `base-uri`, `form-action` are set.

### 2/5. IDOR and draft courses (High)
- **Root cause:** `!$course->instructor_id === Auth::id()` always false, so drafts were visible; public routes used the default guard; free-preview lessons ignored course status; public responses returned full instructor/reviewer records.
- **Fix:** `canSeeUnpublished()` (owner or admin) used in show/curriculum/reviews/lessons; public routes read the Sanctum user; public payloads limited to id, name, avatar and profile headline/links.
- **Tested/not:** **Written, not run:** `DraftCourseAccessTest`.

### 1. Administrator access control
- Every `/admin` route is inside `auth:sanctum + role:admin + admin.mfa` (checked by `scripts/audit-routes.php` with mutation tests). Every unauthenticated write route is on a reviewed allow-list.
- **UNRESOLVED:** `UserController` (25 routes), `ForumController` (16) and `LearningPathController` (10) do not exist, so those 51 routes return 500 today. Their handlers (admin user management, platform analytics, forums, learning paths) cannot be audited because the code is not in the repository. I did not invent them. Please tell me whether they exist elsewhere or should be written; until then the admin user list, role changes and those analytics are unreviewed.

### 10. AI
- **Fix:** length and shape limits (`content` 20,000; `context` 5,000; history at most 10 items, role `user|assistant`, 2,000 characters each; study-plan topics capped), untrusted text wrapped in `<untrusted_data>` with a guard system message, control characters stripped, draft course material no longer fed to the model, throttled 10/min and 200/day. The model has no tools or data access, so there is nothing to restrict.
- **Remaining:** prompt injection cannot be fully prevented; output is shown as text, never executed. **Written, not run:** `AiLimitsTest`.

### 8/13. Secrets
- No service-role or database keys in `frontend/` (script ok); `.env` ignored, none in Git history. `.env.example` now has `APP_DEBUG=false`. If any real key was ever shared in chat or screenshots, rotate it.

### 5/9. Quantity and paging
- The app has no quantity field. `per_page`/`limit` were unvalidated in 12 places; now clamped by one helper (`Controller::perPage`). **Written, not run:** per-page test.

### 3, 4, 8, 12, 14
- Token storage (3): see remaining risks above. Price tampering (4): price is computed on the server, re-confirmed. Mass assignment (8): `User::$fillable` still lists `role_id` and `is_active`; no code path passes request input there, but remove them. Uploads (12): `uploadVideo` is a placeholder; re-audit when real uploads land. SQL injection (14): all queries use bound parameters (static review).

### Also
- CORS now restricted to `FRONTEND_URL` (`config/cors.php`); security headers in `next.config.ts`; audit log redacts MFA secrets.

## Database changes
Migration `2026_12_26_000001_security_hardening`: user MFA columns; unique `coupon_usages.payment_id`; coupon CHECKs; completed-payment CHECK; coupon limit trigger; audit redaction. Reversible; CI rollback step is now 12.

## Before production
1. Run `php artisan test` (CI) and fix anything the unrun feature tests reveal.
2. Test payments in Stripe/Paystack test mode end to end.
3. Decide on the three missing controllers.
4. Run `pnpm build`; consider a nonce-based CSP.
5. Admins re-login and enrol MFA; set `FRONTEND_URL`, mail, and provider secrets.

**Final status:** code fixes complete for items 1-11 except the unresolved missing controllers; critical/high fixes are *tested* at unit, database and browser level and *written but unexecuted* at the HTTP level. The completion criterion "independently retested" is therefore **not yet met** for the Laravel layer.

## Addendum 28 Dec 2026: found while preparing for launch
- **Laravel Sanctum was never installed.** It is not in `composer.json` or `composer.lock`, and no migration creates `personal_access_tokens`. A fresh install could not sign anyone in (`HasApiTokens` class missing). I added `laravel/sanctum:^4.0` to `composer.json` and created the token table in migration `2026_12_27_000001` (skipped if it exists). **You must run `composer require laravel/sanctum:^4.0` (or `composer update laravel/sanctum`) and commit the new `composer.lock`**; I cannot update the lock file offline.
- AI prompts for recommendations and study plans were broken (see docs/PRIVACY-VERIFICATION.md); fixed and wrapped as untrusted data.
- Profile photos moved to private storage; `local` disk no longer serves files.
- Audit log: user names and emails are no longer written to it.
