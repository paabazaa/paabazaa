# "Real product" checklist (20 items)

| # | Item | Where |
|---|------|-------|
| 1 | Custom 404 page | `frontend/src/app/not-found.tsx` |
| 2 | Clear CTA above the fold | Home hero: "Explore Courses" and "Start Learning Free" |
| 3 | Unique meta title for every page | `metadata` in each page or route `layout.tsx` (title template `%s \| LearnHub`) |
| 4 | Meta description for every page | Same files |
| 5 | Open Graph image | `public/og-image.png` (1200x630), set in `app/layout.tsx` |
| 6 | Custom favicon | `public/favicon.ico`, `icon-32.png`, `icon-192.png`, `apple-touch-icon.png` |
| 7 | robots.txt | `app/robots.ts` (private areas disallowed) |
| 8 | XML sitemap | `app/sitemap.ts`, list in `lib/site.ts` |
| 9 | Alt text for meaningful images | Course and path thumbnails use the title |
| 10 | Responsive breakpoints | Tailwind layouts; viewport meta in `layout.tsx` |
| 11 | Sticky mobile CTA | `components/StickyMobileCta.tsx` (home, signed-out visitors, phones) |
| 12 | Loading states | `app/loading.tsx`, buttons show `isLoading` |
| 13 | Form validation and error states | Login, register, contact: inline messages with `aria-invalid` and `role="alert"` |
| 14 | Thank-you page after a form | `/thank-you` (after the contact form) |
| 15 | Privacy policy | `/privacy` |
| 16 | Terms of service | `/terms` |
| 17 | Cookie consent | `components/CookieConsent.tsx`; `/cookies` can reset the choice |
| 18 | Analytics | Google Analytics loads only after Accept, only if `NEXT_PUBLIC_GA_ID` is set |
| 19 | Real contact information | Contact form saves to `contact_messages`; email, phone and address come from `NEXT_PUBLIC_CONTACT_*` env vars |
| 20 | Error handling and accessibility | `error.tsx`, `global-error.tsx`, skip link, labelled fields, `/accessibility` |

## You must fill in before launch
- `NEXT_PUBLIC_APP_URL` (your real domain; used by sitemap, robots, social previews)
- `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_ADDRESS`
- `NEXT_PUBLIC_GA_ID` (optional)
- Have a lawyer review `/privacy`, `/terms` and `/cookies`; they are sensible drafts, not legal advice.

## SEO
- All titles, descriptions, canonical, Open Graph and Twitter tags come from `frontend/src/lib/seo.ts` (one table, easy to edit). Titles stay within 60 characters including " | LearnHub"; descriptions are 120 to 160 characters.
- Pages whose content is not written yet (about, blog, careers, press, faqs, affiliates) are `noindex` and left out of the sitemap. Remove `noindex: true` from their entry in `seo.ts` once the page has real content.
- Sitemap: `app/sitemap.ts` (lists indexable pages plus every course, category and learning path from the API). Dates come from `scripts/lastmod.mjs`, which runs before each build.
- Robots: `app/robots.ts` lets Google in and closes admin, private and API paths.
- Structured data: Organization and WebSite on the home page, Course on each course page.

## Privacy and accounts (added 28 Dec 2026)
- [ ] `composer require laravel/sanctum:^4.0` and commit `composer.lock` (Sanctum was missing)
- [ ] Run `pnpm build`, `pnpm lint`, and the CI workflow; fix anything they report
- [ ] Set SMTP in the server `.env`, run `php artisan mail:check you@yourdomain`, confirm the message ARRIVES
- [ ] Set `APP_NAME=PAABAZAA`, `FRONTEND_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_ADDRESS`
- [ ] Fill every yellow "to confirm" item on `/privacy`
- [ ] Run `php artisan migrate` then `php artisan photos:make-private`
- [ ] Make sure the scheduler runs (`php artisan schedule:run` every minute) so `privacy:purge` works
- [ ] Replace sample testimonials and sample forum content in `HomeContent.tsx` and `forums` pages with real content or remove them (they are invented)
