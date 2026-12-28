# Privacy policy: what was checked in the code (updated 28 Dec 2026)

Every statement in `frontend/src/app/privacy/page.tsx` was re-checked against the code. Status words: **Active** (works now), **Configured by you** (needs your settings), **Partial**, **Not present**.

| Statement in the policy | Status | Evidence / change made |
|---|---|---|
| Name, email, hashed password, role, student/instructor number | Active | `users` |
| Date of birth collected at registration | Active (new) | `AuthController::register`, required |
| Under 13 refused; 13 to 15 need guardian email and confirmation; a notice email is sent to the guardian; nothing is verified | Active (new), notice depends on mail being configured | `register`, `config/platform.php` (`MIN_AGE`, `GUARDIAN_CONSENT_AGE`) |
| Photos in private storage, signed 15-minute links, hidden from strangers, re-saved as plain JPEG | Active (new) | `ProfilePhotos`, `ProfilePhotoController`, `UserProfile::avatar_url`; old public files need `php artisan photos:make-private` |
| Contact form stores IP | Active | `ContactController` |
| Audit log has no names or emails | Active (new; older rows may still hold them for up to 24 months) | migration `2026_12_27_000001` |
| Account deletion in the dashboard and what it keeps | Active (new) | `AuthController::deleteAccount`, `erase_user()`, 22 SQL checks |
| Retention periods | Active (new) | `docs/DATA-RETENTION.md`, `privacy:purge` |
| Google Analytics only after Accept, withdrawal deletes cookies | Active in code; only runs if `NEXT_PUBLIC_GA_ID` is set | `lib/consent.ts`, 11 browser checks. The policy no longer says IP is anonymised (not true for GA4) |
| AI sends text you type, up to 10 chat messages, lesson text, and interests/skills/goals/course titles for recommendations and plans; no name, email or photo | Active when a key is set | **Found and fixed:** the recommendation and study-plan prompts contained PHP text that was never interpolated, so the course list and profile data were never actually sent and the features could not work. Now rendered and checked. |
| AI requests are not stored by us | Verified: no table or log of prompts; error logs hold error messages only | `AiController` |
| OpenAI first, Anthropic if that fails | Active when keys set | `callAiApi` (a failed OpenAI call falls through to Anthropic) |
| Email for verification and password reset | **Configured by you.** `MAIL_MAILER=log` delivers nothing. Run `php artisan mail:check you@domain` after setting SMTP; do not claim delivery until the message arrives. | `CheckMail` |
| Payments | Partial, switched off | `PAYMENTS_ENABLED=false` |
| Brevo, Cloudflare analytics, ElevenLabs, AI video/narration workflow | Not present | grep |

## Placeholders you must fill (shown in yellow on the policy page)
Registered business name, registered address (`NEXT_PUBLIC_CONTACT_ADDRESS`), Data Protection Commission registration number, privacy contact email (`NEXT_PUBLIC_CONTACT_EMAIL`), hosting/database/email provider names, whether Google Analytics is on, and which AI providers and retention terms apply. Search the page for "to confirm".

## Still needs a human decision
1. Brand: the site now says PAABAZAA everywhere in user-facing text. Technical names (localStorage key `auth_token`, database name, repo name) are unchanged on purpose.
2. Have a lawyer familiar with Act 843, UK GDPR and EU GDPR review the policy.
3. Parental consent is a notice, not verified consent. If you need stronger proof, that needs a real workflow.
4. Decide inactive-account expiry and whether reviews/forum posts should be deleted with the account.
