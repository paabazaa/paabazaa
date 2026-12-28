import Link from 'next/link';
import { CookieReset } from '@/components/CookieConsent';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/cookies');

export default function Page() {
  return (
    <PageShell title="Cookie Policy">
      <Prose updated="December 28, 2026">
        <p>{site.name} keeps this to a minimum.</p>
        <h2>Essential (always on)</h2>
        <ul>
          <li>A sign-in token kept in your browser&apos;s local storage so you stay signed in.</li>
          <li>Your cookie choice (stored in local storage), so we do not ask you every visit.</li>
        </ul>
        <h2>Analytics (only if you accept)</h2>
        <p>
          {site.gaId
            ? <>This site can use Google Analytics to count visits and the pages people use. It is loaded <strong>only after you press Accept</strong>. Until then, and if you press Decline, no analytics script is loaded and no analytics cookies are set. When it runs, Google receives your visit details, including your IP address, and sets cookies whose names start with <code>_ga</code>.</>
            : <>Analytics is currently <strong>switched off</strong> on this site: no analytics script is loaded and no analytics cookies are set, whatever you choose below. If we turn on Google Analytics, it will load only after you press Accept.</>}
        </p>
        <h2>Change your mind or withdraw consent</h2>
        <p>Withdrawing is as easy as giving consent: use the buttons below at any time. Withdrawing switches analytics off and deletes the analytics cookies in your browser.</p>
        <CookieReset />
        <p><Link href="/privacy">Privacy Policy</Link></p>
      </Prose>
    </PageShell>
  );
}
