import Link from 'next/link';
import { CookieReset } from '@/components/CookieConsent';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Cookie Policy', description: 'How LearnHub uses cookies and local storage.' };

export default function Page() {
  return (
    <PageShell title="Cookie Policy">
      <Prose updated="December 22, 2026">
        <p>{site.name} keeps this to a minimum.</p>
        <h2>Essential (always on)</h2>
        <ul>
          <li>A sign-in token kept in your browser&apos;s local storage so you stay signed in.</li>
          <li>Your cookie choice, so we do not ask you every visit.</li>
          <li>Your light or dark display preference.</li>
        </ul>
        <h2>Analytics (only if you accept)</h2>
        <p>If we have analytics switched on and you press <strong>Accept</strong> in the cookie banner, we load an analytics service that counts visits and the pages people use. If you press <strong>Decline</strong>, it never loads.</p>
        <h2>Change your mind</h2>
        <p>Use the button below to clear your choice. The banner will ask again.</p>
        <CookieReset />
        <p><Link href="/privacy">Privacy Policy</Link></p>
      </Prose>
    </PageShell>
  );
}
