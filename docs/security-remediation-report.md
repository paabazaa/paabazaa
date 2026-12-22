# Security Remediation Report

**Repository:** `paabazaa/paabazaa`  
**Branch:** `security/hardening-audit`  
**Pull request:** [#1](https://github.com/paabazaa/paabazaa/pull/1)  
**Assessment date:** 2026-12-22  
**Status:** Remediation in progress — not approved for production.

## Executive summary

The existing Next.js 16 / Laravel 12 application was retained. Targeted changes address registration verification bypass, lesson HTML injection, draft-course and assessment access, payment initialization and webhook trust, coupon eligibility/race conditions, AI input boundaries, public instructor email exposure, API throttling, token lifetime and CORS configuration.

At commit `9917a6930b03f977488f20728ebc618c434d1771`, the backend CI matrix passed on PHP 8.2, 8.3 and 8.4: **38 tests passed, 414 assertions per matrix job**. The suite now covers provider checkout/webhook test flows, unsigned verification links, coupon scope, unpublished lesson/assessment access, expired subscription access, answer-key disclosure and instructor ownership of assessment results. GitHub's repository-history secret scan also passed; the frontend source security scan passed across 49 files. The branch also revokes API tokens before administrator account deletion, defaults session cookies to Secure in production, adds login/register/MFA screens, and adds a Suspense boundary for search query parameters. The full root CI passed at commit `9c70d398c32fdca2409b90bd6f130a73f7d43b08`, including backend PHP matrix, Gitleaks history scan, frontend source scan, lint, type-check and production build. A later search-page dependency cleanup is on the current branch and its follow-up CI is pending.

**Production decision: NO-GO.** Real provider sandbox deliveries, administrator MFA end-to-end and database concurrency tests remain outstanding. Frontend lint/type-check and the production build are being rerun after the auth screens, Suspense boundaries and lint workflow paths were corrected; do not claim the current full build green until its CI job completes.

## Reassessment of the 14 original categories

| # | Category | Original finding | Current status |
|---|---|---|---|
| 1 | Administrator access | PASS; some routes not verified | PARTIAL |
| 2 | IDOR / draft-course access | PASS with draft-course leak (Medium) | PARTIAL |
| 3 | Browser-exposed secrets | PASS; low note | PARTIAL — no hard-coded provider secrets found; bearer auth token remains in localStorage and should move to HttpOnly cookies |
| 4 | Price tampering | PASS | PASS by source inspection |
| 5 | Invalid quantities | N/A; low note | N/A for commerce quantities; progress bounds added |
| 6 | Fake payment | FAIL; Critical, dormant | PARTIAL — provider flow implemented; success path not independently tested |
| 7 | Coupon abuse | FAIL; Medium, dormant | PARTIAL — validation/reservation implemented; concurrency test pending |
| 8 | Mass assignment / role escalation | PASS; low note | PASS by prior audit; full regression sweep pending |
| 9 | Login, reset and verification | FAIL; High | PARTIAL — key bypasses addressed; complete auth lifecycle tests pending |
| 10 | AI prompt injection / limits | PASS but no limits; Medium | PARTIAL — safeguards and limits added; adversarial tests pending |
| 11 | XSS | FAIL; High | PARTIAL — lesson sink removed; 41-file frontend source scan passed, server-rendering review still required |
| 12 | Unrestricted file uploads | PASS; low note | NOT VERIFIED in this remediation |
| 13 | Secrets in .env / Git history | PASS | PASS for GitHub history scan at commit 93bf7f7; rotate any discovered historical credentials and rescan after future changes |
| 14 | SQL injection | PASS | PASS by prior audit; full regression sweep pending |

### Detailed findings

#### 1. Administrator access — PARTIAL
**Root cause:** The existing `CheckRole` middleware existed, but the Laravel 12 bootstrap did not register its `role` middleware alias. The alias is now registered. Administrator routes continue to use role checks. TOTP MFA setup, confirmation and login verification were added. Eight hashed one-time recovery codes are generated at confirmation, shown once and consumed atomically during login.

**Files:** `backend/bootstrap/app.php`, `backend/app/Http/Middleware/CheckRole.php` (reviewed, unchanged), `backend/routes/api.php`, `backend/app/Http/Controllers/Api/AuthController.php`, `backend/app/Models/User.php`, MFA migrations `2026_12_22_000001_add_admin_mfa_to_users_table.php` and `2026_12_22_000004_add_admin_mfa_recovery_codes_to_users.php`.

**Remaining:** Admin API routes require the MFA-enabled account flag and a token with the dedicated `admin:access` ability; legacy wildcard tokens are rejected. Login issues a restricted `mfa:setup` token until enrollment is confirmed. The recovery-code single-use login path is covered by an automated regression test. Full end-to-end tests for valid/invalid TOTP login, lockout and MFA rotation are still required; the recovery codes must be stored by administrators securely when first displayed.

#### 2. IDOR and draft-course access — PARTIAL
**Root cause:** The unpublished-course ownership condition used an invalid negation/comparison expression. Lesson endpoints also needed explicit unpublished-course checks.

**Fix:** Corrected owner/admin comparisons in course detail and curriculum paths; added draft-course checks to lesson display/content; completed enrollments retain lesson access.

**Files:** `backend/app/Http/Controllers/Api/CourseController.php`, `backend/app/Http/Controllers/Api/LessonController.php`.

**Additional corrections:** Direct access to unpublished free-preview lessons is blocked; learner access to unpublished/unavailable assessments is blocked; paid course lesson payloads are hidden unless the viewer is the course owner/admin or has a valid, unexpired enrollment; assessment answer keys are hidden from instructors who are merely enrolled in another instructor's course. Assessment result access is restricted to the attempt owner, owning instructor or administrator. Administrator account deletion now revokes personal access tokens first.

**Files:** `backend/app/Http/Controllers/Api/CourseController.php`, `LessonController.php`, `AssessmentController.php`, `UserController.php`, and `backend/tests/Feature/SecurityRemediationTest.php`.

**Remaining:** Object-level authorization still needs a full endpoint-by-endpoint test across forums, learning paths, certificates, profiles and instructor resources.

#### 3. Browser-exposed secrets — PARTIAL
**Review:** The frontend source scan checks for hard-coded provider keys, private keys, bearer credentials, public secret environment variables and unsafe HTML sinks. Provider keys remain server-side and the API base URL is public configuration. No hard-coded provider secret was detected by the source/history scans.

**Residual risk:** `frontend/src/lib/api.ts` persists Sanctum bearer tokens in `localStorage`. This is not a hard-coded provider secret, but any successful same-origin XSS could read the user's token. A full migration to Sanctum stateful HttpOnly Secure cookies and CSRF protection has not been completed; do not treat the static secret scan as proof that browser credentials are unexposed.

**Files:** `frontend/src/lib/api.ts`, frontend auth pages and `backend/config/services.php`.

**Validation:** CI source scans and repository-history Gitleaks scan passed at prior commits. Confirm deployment artifacts, environment variables, hosting logs and external CI secrets; automated scans cannot prove secrets are absent from every external system.

#### 4. Price tampering — PASS by source inspection
**Evidence:** Checkout obtains course prices from server-side course records and learning-path price from server-side course totals. Client-supplied amount is not used as the payment amount.

**File:** `backend/app/Http/Controllers/Api/PaymentController.php`.

**Remaining:** Add tests proving submitted client amount fields cannot alter the server-calculated amount, and test currency/rounding for each enabled currency.

#### 5. Quantity validation — N/A / bounded progress
No inventory/cart quantity flow was identified in the reviewed checkout path. Lesson progress fields now have upper bounds for watch time, position and heatmap size.

**File:** `backend/app/Http/Controllers/Api/LessonController.php`.

**Remaining:** Reassess if quantity-bearing commerce or bulk enrollment endpoints are introduced.

#### 6. Fake payment — PARTIAL, Critical
**Root cause:** Checkout previously returned simulated gateway data; webhook signature checks were commented out and successful status handling did not establish authoritative provider payment.

**Fix:** Stripe PaymentIntents and Paystack transactions are initialized through provider APIs. Stripe webhook signatures include timestamp validation; Paystack HMAC signatures are checked. Paystack success is verified with the provider API. Amount, currency, reference and Stripe PaymentIntent ID are compared with the stored payment before fulfillment. Duplicate processing is guarded with row locks and pending-state checks. Gateway initialization failure returns an error rather than fake credentials.

**Files:** `backend/app/Http/Controllers/Api/PaymentController.php`, `backend/config/services.php`, `backend/.env.example`.

**Tests:** Invalid Stripe and Paystack signatures are rejected. Automated tests exercise Stripe PaymentIntent initialization, signed Stripe webhook fulfillment, Paystack transaction initialization and server-side verification using HTTP test doubles. These test doubles exercise the application/provider boundary; they are not used by production code. Provider sandbox credentials and actual provider-delivered webhook events have not been independently exercised.

**Remaining:** Configure real Stripe/Paystack sandbox credentials and independently test successful/failed payments, amount mismatch, currency mismatch, duplicate/replayed webhooks, delayed events, partial/full refunds and fulfillment idempotency. Do not enable production payments yet.

#### 7. Coupon abuse — PARTIAL, Medium
**Root cause:** Invalid/inapplicable coupons could be silently ignored; coupon scope did not distinguish course and learning-path identifiers; checkout did not reserve coupon capacity atomically.

**Fix:** Invalid, expired, exhausted, out-of-scope and below-minimum coupons are rejected. Scope is checked by purchase type. Pending payments reserve capacity, and checkout locks the coupon row while validating and creating the payment. A migration replaces the one-use-per-user unique constraint with a non-unique lookup index so configured per-user limits can operate.

**Files:** `backend/app/Models/Coupon.php`, `backend/app/Http/Controllers/Api/PaymentController.php`, new coupon usage migration, `backend/tests/Feature/SecurityRemediationTest.php`.

**Tests:** Course vs learning-path scope isolation and checkout/payment reservation paths are covered. Concurrent multi-process redemption and production database locking still need explicit tests. Abandoned pending payments may continue reserving coupon capacity until their payment state is reconciled; implement a provider-safe expiry/reconciliation policy before production.

#### 8. Mass assignment / role escalation — PASS by prior audit
The prior audit reported allowlisted model fields. No broad mass-assignment relaxation was introduced. The User model hides the administrator MFA secret.

**File:** `backend/app/Models/User.php`.

**Remaining:** Re-run a full mass-assignment test matrix for user role, admin flags, course ownership, payment status and coupon counters.

#### 9. Login, password reset and email verification — PARTIAL, High
**Root cause:** Registration issued a token before verification; verification relied on the authenticated request instead of a signed verification URL; password recovery exposed account existence.

**Fix:** Registration sends verification and no longer returns a token. Verification validates signed URL, user ID and email hash. Email changes clear verification and send a new verification message. Login/register/reset/resend routes are throttled. Password reset responses do not disclose whether an account exists. Sanctum token expiry defaults to 60 minutes. Session cookies are HTTP-only and SameSite=Lax by default; `SESSION_SECURE_COOKIE` now defaults to true when `APP_ENV=production` (local development can explicitly set it false).

**Files:** `backend/app/Http/Controllers/Api/AuthController.php`, `backend/routes/api.php`, `backend/config/sanctum.php`, `backend/config/auth.php`, `backend/config/session.php`, `backend/.env.example`, `frontend/src/app/login/page.tsx`, `frontend/src/app/register/page.tsx`, `frontend/src/app/admin/mfa/page.tsx`.

**Frontend integration:** Added sign-in handling for authenticator/recovery codes, a registration form that explicitly waits for email verification, and an administrator MFA enrollment page that displays the one-time recovery codes after confirmation.

**Tests:** Unsigned verification links are rejected. Complete registration/login/reset/email-delivery/token-revocation tests are pending.

#### 10. AI prompt injection / limits — PARTIAL, Medium
**Root cause:** AI endpoints accepted lengthy user/context/history data and did not impose explicit per-account generation throttles or a clear untrusted-input boundary.

**Fix:** Added size limits, conversation role validation, prompt delimiters, explicit rules treating supplied content/history as untrusted, no-tool/no-external-action restrictions, a prompt size ceiling and 10 requests/minute per account.

**Files:** `backend/app/Http/Controllers/Api/AiController.php`, `backend/app/Providers/AppServiceProvider.php`, `backend/routes/api.php`, `backend/config/services.php`.

**Remaining:** Adversarial prompt-injection tests, provider output handling, usage-cost quotas and provider timeout/retry tests.

#### 11. XSS — PARTIAL, High
**Root cause:** The lesson page inserted lesson content using `dangerouslySetInnerHTML` without sanitization.

**Fix:** Lesson content is rendered as text with whitespace preservation, so markup is not executed.

**File:** `frontend/src/app/learn/[courseSlug]/[lessonSlug]/page.tsx`.

**Validation:** The frontend security source scan passed across 41 files and found no remaining configured dangerous DOM sinks. **Remaining:** Review any server-side templates, markdown/HTML rendering plugins, externally hosted content and browser runtime behavior; do not enable raw HTML rendering without a vetted sanitizer and regression tests.

#### 12. Unrestricted file uploads — PARTIAL / NOT FULLY VERIFIED
Avatar upload requires an image, an extension allowlist and a 2 MB limit. Video upload checks both allowed extensions and detected MIME types, and requires an authorized course instructor/admin; it currently allows files up to 2 GB and is rate-limited. The provider upload helper remains a placeholder rather than a completed Mux/Cloudflare/S3 integration. Verify actual storage behavior, storage outside executable web roots, malware scanning where appropriate, request/body limits at the proxy, quotas and cleanup. Do not treat the placeholder provider helper as production upload security.

#### 13. Secrets in .env / Git history — NOT VERIFIED
The original audit marked this PASS. Environment example values were hardened and provider keys are documented as server-side secrets, but no complete repository-history secret scan was run. Rotate any real key found in history; deleting a file in a later commit does not remove prior exposure.

#### 14. SQL injection — PASS by prior audit; current exhaustive scan pending
The original audit found parameterized Eloquent/query-builder usage. No raw SQL injection finding was confirmed in the reviewed remediation scope. A complete current scan of raw SQL, dynamic order clauses and user-controlled identifiers has not been independently completed; keep this category open for final verification.

## Database changes

Three new additive migrations were introduced:
1. `2026_12_22_000001_add_admin_mfa_to_users_table.php` — adds nullable administrator TOTP secret, MFA-enabled flag and replay counter.
2. `2026_12_22_000002_allow_configured_coupon_reuse.php` — replaces the coupon/user unique index with a non-unique index so configured per-user redemption limits can be represented.
3. `2026_12_22_000004_add_admin_mfa_recovery_codes_to_users.php` — adds nullable JSON storage for hashed, one-time MFA recovery codes.

The pre-existing `2026_12_22_000003_add_user_subscription_id_to_enrollments.php` migration was retained unchanged.

No existing migrations were rewritten. Run migrations in staging and verify rollback behavior before production.

## Tests performed

**Backend CI matrix:** [Run 51160320969 — commit 9917a69](https://github.com/paabazaa/paabazaa/actions/runs/51160320969)

- PHP 8.2: PASS
- PHP 8.3: PASS
- PHP 8.4: PASS
- Test suite: **38 passed, 414 assertions per matrix job**.

Additional CI evidence:
- Repository-history secret scan: PASS at commit `93bf7f7`.
- Frontend source security scan: PASS (49 files scanned).
- Frontend security source scan: PASS (49 source files scanned); lint and TypeScript check: PASS; production build: PASS in [root CI run 51160681067](https://github.com/paabazaa/paabazaa/actions/runs/51160681067). The run also passed the Gitleaks repository-history scan. A subsequent small search-page dependency cleanup is pending its own follow-up run.
- Production build: earlier failed because `Footer.tsx` read `new Date()` during prerender; replaced with a stable year to remove the prerender-time clock read. The rerun was still in progress at last inspection.
- Latest branch search dependency cleanup is pending follow-up CI; the preceding complete root CI run passed.

Covered by the backend suite:
- invalid Stripe and Paystack webhook signatures rejected;
- test-mode Stripe and Paystack checkout/webhook flows call provider endpoints and require server-side verification; client-supplied amount is ignored; mismatched Stripe/Paystack amounts do not fulfill payments; duplicate webhook delivery does not duplicate subscription entitlements;
- unsigned email verification URL rejected; registration does not issue a token; email change revokes tokens; unknown password-reset email receives generic response;
- administrator setup route authentication, MFA gate, legacy wildcard-token denial, admin-access ability checks, stable unconfirmed MFA setup secrets, single-use recovery codes, and no recovery-code consumption before email verification;
- coupon scope cannot cross course/learning-path types; pending checkouts reserve global and per-user coupon capacity;
- public course detail/curriculum do not expose paid lesson content;
- unpublished free-preview lesson cannot be accessed;
- enrolled student cannot view/start unpublished assessment;
- non-owning instructor enrolled as a student cannot see assessment answer keys;
- instructor cannot access another instructor's assessment results;
- expired subscription and refunded enrollment cannot grant course access;
- full refund revokes completed course enrollment.

Not independently verified:
- actual Stripe/Paystack sandbox transactions and real provider-delivered webhook retries/replay;
- parallel coupon redemption under MySQL/PostgreSQL and abandoned checkout reconciliation;
- full administrator TOTP success/recovery/lockout lifecycle;
- upload provider integration, storage isolation and malware/quotas;
- complete server-side XSS and SQL-injection sweeps;
- production environment settings, mail delivery, TLS, database backups and deployment hardening.

## Final security decision

**NO-GO for production.** Keep this PR in draft until the outstanding critical/high items are tested and independently reviewed. Do not merge or enable real payments based solely on the current backend test matrix.
