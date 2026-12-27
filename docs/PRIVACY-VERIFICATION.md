# Privacy policy: what was checked in the code (27 Dec 2026)

Each statement in `frontend/src/app/privacy/page.tsx` was checked against the repository. Status words follow your five levels.

| Service / data | Status | Evidence |
|---|---|---|
| Name, email, hashed password, role, student/instructor number | **Active** | `users` table; `Hash::make` |
| Registration photo (shown on ID card) | **Active** | `AuthController::register` stores on the `public` disk (`avatars/`) |
| Optional profile fields incl. date of birth, location, skills, goals | **Active** (columns exist) | `user_profiles` |
| Admin two-step secret and recovery codes | **Active** (this branch) | `users.two_factor_*`, encrypted/hashed |
| Contact form with IP address | **Active** | `contact_messages.ip_address` |
| Sessions and API tokens, IP and user agent | **Active** | `sessions`, `personal_access_tokens`, token expiry 1 to 30 days |
| Audit log of record changes and actor | **Active** | `audit_logs` |
| Assessments, attempts, answers, peer review, certificates, forums, reviews | **Active** | tables and routes |
| Email for verification and password reset | **Configured only by you**: `.env.example` sets `MAIL_MAILER=log`, so no email is delivered until you add SMTP or a provider. The policy says "an email service" and names none. | `backend/.env.example` |
| Brevo | **Not in the code.** Not named in the policy. | grep: no match |
| Analytics | **Installed, inactive by default.** Google Analytics (not Cloudflare) loads only if `NEXT_PUBLIC_GA_ID` is set and the visitor accepts. | `CookieConsent.tsx` |
| Cloudflare Web Analytics | **Not in this repository.** (It appeared in your earlier SURGICISS answers.) | grep: no match |
| AI tools (OpenAI or Anthropic) | **Installed, inactive until an API key is set.** Requests are not stored. Recommendations send interests, goals and course titles. | `AiController`, `config/services.php` |
| AI multimedia workflow (narration, video assembly, ElevenLabs, transcription) | **Not integrated in the application.** Not claimed in the policy. | no server code |
| Payments (Stripe, Paystack) | **Partially implemented, switched off** (`PAYMENTS_ENABLED=false`, all courses free). Policy says none active. | `PaymentController`, middleware |
| Embedded video providers | **Supported** by the player (YouTube, Vimeo, Mux, Cloudflare Stream); only active when a lesson uses one. | `VideoPlayer.tsx` |
| Advertising / trackers | **None** | grep |

## Things you must decide or provide
1. **Legal identity and address.** The policy names the site (`LearnHub` from `src/lib/site.ts`; your messages call it PAABAZAA) and shows the address and email only if `NEXT_PUBLIC_CONTACT_ADDRESS` / `NEXT_PUBLIC_CONTACT_EMAIL` are set. Set them, and tell me if the brand name should change.
2. **Data Protection Commission registration.** Ghana requires controllers to register. The policy does not claim you are registered. Check and add it.
3. **Retention and deletion.** There is no in-app "delete my account" and no automatic purge, so deletion is by request. The policy promises action within one month; make sure someone does it. Soft-deleted rows stay until removed by hand.
4. **Public photo storage.** Photos sit on the public disk under unguessable names, but a URL still works for anyone who has it. Consider private storage with signed URLs.
5. **Age rule.** The policy says under 13 not targeted and under 16 needs a parent. Registration does not check age.
6. **Hosting and email provider names**, and where they process data, for the international-transfer section.
7. Have a lawyer familiar with Act 843, UK GDPR and EU GDPR review the text. This is a plain-language draft, not legal advice.
