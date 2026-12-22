# Security Remediation Report

**Repository:** `paabazaa/paabazaa`  
**Branch:** `security/hardening-audit`  
**Pull request:** [#1](https://github.com/paabazaa/paabazaa/pull/1)  
**Assessment date:** 2026-12-22  
**Status:** Remediation in progress — not approved for production.

## Executive summary

The existing Next.js 16 / Laravel 12 application was retained. Targeted changes address registration verification bypass, lesson HTML injection, draft-course access, payment initialization and webhook trust, coupon eligibility/race conditions, AI input boundaries, public instructor email exposure, API throttling, token lifetime and CORS configuration.

The backend CI matrix passed on PHP 8.2, 8.3 and 8.4 at head commit `1db77e8d51b39c4a9128e1c55105e0fa8f61ea89`: **7 tests passed, 9 assertions**. The tests cover invalid Stripe/Paystack signatures, unsigned email verification links, unauthenticated MFA setup and coupon purchase-scope isolation. They do not yet prove successful provider payments or all authorization cases.

**Production decision: NO-GO.** Critical payment success/refund/fulfillment paths and mandatory administrator MFA need end-to-end verification. The root CI/frontend and deployment workflows are not confirmed green.

## Reassessment of the 14 original categories

| # | Category | Original finding | Current status |
|---|---|---|---|
| 1 | Administrator access | PASS; some routes not verified | PARTIAL |
| 2 | IDOR / draft-course access | PASS with draft-course leak (Medium) | PARTIAL |
| 3 | Browser-exposed secrets | PASS; low note | PASS in reviewed files; full scan pending |
| 4 | Price tampering | PASS | PASS by source inspection |
| 5 | Invalid quantities | N/A; low note | N/A for commerce quantities; progress bounds added |
| 6 | Fake payment | FAIL; Critical, dormant | PARTIAL — provider flow implemented; success path not independently tested |
| 7 | Coupon abuse | FAIL; Medium, dormant | PARTIAL — validation/reservation implemented; concurrency test pending |
| 8 | Mass assignment / role escalation | PASS; low note | PASS by prior audit; full regression sweep pending |
| 9 | Login, reset and verification | FAIL; High | PARTIAL — key bypasses addressed; complete auth lifecycle tests pending |
| 10 | AI prompt injection / limits | PASS but no limits; Medium | PARTIAL — safeguards and limits added; adversarial tests pending |
| 11 | XSS | FAIL; High | PARTIAL — confirmed lesson sink removed; repository-wide scan pending |
| 12 | Unrestricted file uploads | PASS; low note | NOT VERIFIED in this remediation |
| 13 | Secrets in .env / Git history | PASS | NOT VERIFIED by a full history scan |
| 14 | SQL injection | PASS | PASS by prior audit; full regression sweep pending |

### Detailed findings

#### 1. Administrator access — PARTIAL
**Root cause:** The existing `CheckRole` middleware existed, but the Laravel 12 bootstrap did not register its `role` middleware alias. The alias is now registered. Administrator routes continue to use role checks. TOTP MFA setup, confirmation and login verification were added.

**Files:** `backend/bootstrap/app.php`, `backend/app/Http/Middleware/CheckRole.php` (reviewed, unchanged), `backend/routes/api.php`, `backend/app/Http/Controllers/Api/AuthController.php`, `backend/app/Models/User.php`, new MFA migration.

**Remaining:** MFA is not mandatory for every administrator by default. Positive tests for administrator login, role denial, MFA enrollment, valid/invalid TOTP, recovery and lockout are required.

#### 2. IDOR and draft-course access — PARTIAL
**Root cause:** The unpublished-course ownership condition used an invalid negation/comparison expression. Lesson endpoints also needed explicit unpublished-course checks.

**Fix:** Corrected owner/admin comparisons in course detail and curriculum paths; added draft-course checks to lesson display/content; completed enrollments retain lesson access.

**Files:** `backend/app/Http/Controllers/Api/CourseController.php`, `backend/app/Http/Controllers/Api/LessonController.php`.

**Remaining:** Object-level authorization still needs a full endpoint-by-endpoint test across forums, learning paths, assessments, profiles and instructor resources.

#### 3. Browser-exposed secrets — PASS in reviewed files
**Review:** Inspected the API client, lesson page, admin/AI/course/instructor-related frontend files and payment component for common credential patterns. The API base URL is public configuration; provider keys are configured server-side.

**Files:** `frontend/src/lib/api.ts` and inspected frontend source files; `backend/config/services.php`.

**Remaining:** This was not a complete automated scan of every frontend file or built asset.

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

**Tests:** Invalid Stripe and Paystack signatures return unauthorized. No live/test-mode successful charge, duplicate webhook, refund or end-to-end fulfillment test has been completed.

**Remaining:** Configure test credentials and independently test successful/failed payments, amount mismatch, currency mismatch, duplicate/replayed webhooks, delayed events, refunds and fulfillment idempotency. Do not enable production payments yet.

#### 7. Coupon abuse — PARTIAL, Medium
**Root cause:** Invalid/inapplicable coupons could be silently ignored; coupon scope did not distinguish course and learning-path identifiers; checkout did not reserve coupon capacity atomically.

**Fix:** Invalid, expired, exhausted, out-of-scope and below-minimum coupons are rejected. Scope is checked by purchase type. Pending payments reserve capacity, and checkout locks the coupon row while validating and creating the payment. A migration replaces the one-use-per-user unique constraint with a non-unique lookup index so configured per-user limits can operate.

**Files:** `backend/app/Models/Coupon.php`, `backend/app/Http/Controllers/Api/PaymentController.php`, new coupon usage migration, `backend/tests/Feature/SecurityRemediationTest.php`.

**Tests:** Course vs learning-path scope isolation. Concurrent multi-process redemption and production database locking still need explicit tests.

#### 8. Mass assignment / role escalation — PASS by prior audit
The prior audit reported allowlisted model fields. No broad mass-assignment relaxation was introduced. The User model hides the administrator MFA secret.

**File:** `backend/app/Models/User.php`.

**Remaining:** Re-run a full mass-assignment test matrix for user role, admin flags, course ownership, payment status and coupon counters.

#### 9. Login, password reset and email verification — PARTIAL, High
**Root cause:** Registration issued a token before verification; verification relied on the authenticated request instead of a signed verification URL; password recovery exposed account existence.

**Fix:** Registration sends verification and no longer returns a token. Verification validates signed URL, user ID and email hash. Email changes clear verification and send a new verification message. Login/register/reset/resend routes are throttled. Password reset responses do not disclose whether an account exists. Sanctum token expiry defaults to 60 minutes.

**Files:** `backend/app/Http/Controllers/Api/AuthController.php`, `backend/routes/api.php`, `backend/config/sanctum.php`, `backend/config/auth.php`, `backend/.env.example`.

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

**Remaining:** Scan all frontend and backend HTML rendering sinks, including forums, comments, profiles, instructor content, assessment explanations and markdown/rendering libraries.

#### 12. Unrestricted file uploads — NOT VERIFIED
The original audit marked this PASS with a low note. No comprehensive upload re-test was completed in this remediation. Verify MIME/content sniffing, size limits, extension allowlists, storage outside executable web roots, malware scanning where appropriate and authorization.

#### 13. Secrets in .env / Git history — NOT VERIFIED
The original audit marked this PASS. Environment example values were hardened and provider keys are documented as server-side secrets, but no complete repository-history secret scan was run. Rotate any real key found in history; deleting a file in a later commit does not remove prior exposure.

#### 14. SQL injection — PASS by prior audit
The original audit found parameterized Eloquent/query-builder usage. No raw SQL injection finding was confirmed in the reviewed remediation scope. A repository-wide scan of raw SQL, dynamic order clauses and user-controlled identifiers remains required.

## Database changes

Two additive migrations were introduced:
1. `2026_12_22_000001_add_admin_mfa_to_users_table.php` — adds nullable administrator TOTP secret and MFA-enabled flag.
2. `2026_12_22_000002_allow_configured_coupon_reuse.php` — replaces the coupon/user unique index with a non-unique index so configured per-user redemption limits can be represented.

No existing migrations were rewritten. Run migrations in staging and verify rollback behavior before production.

## Tests performed

**GitHub Actions run:** [Backend Tests — PHP 8.2/8.3/8.4](https://github.com/paabazaa/paabazaa/actions/runs/51099439371)

- PHP 8.2: PASS
- PHP 8.3: PASS
- PHP 8.4: PASS
- Test suite: 7 passed, 9 assertions per matrix job.

Covered:
- invalid Stripe webhook signature rejected;
- invalid Paystack webhook signature rejected;
- unsigned email verification URL rejected;
- unauthenticated administrator MFA setup rejected;
- coupon scope cannot cross course/learning-path types.

Not covered:
- successful provider payments and refunds;
- real webhook retries/replay and duplicate fulfillment;
- parallel coupon redemption under MySQL/PostgreSQL;
- complete auth lifecycle and administrator MFA success/recovery;
- full IDOR, XSS, upload, secrets and SQL-injection sweeps;
- frontend lint, type-check and production build.

## Final security decision

**NO-GO for production.** Keep this PR in draft until the outstanding critical/high items are tested and independently reviewed. Do not merge or enable real payments based solely on the current backend test matrix.
