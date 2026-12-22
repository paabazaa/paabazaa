import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Privacy Policy', description: 'How LearnHub collects, uses and protects your information.' };

export default function Page() {
  return (
    <PageShell title="Privacy Policy">
      <Prose updated="December 22, 2026">
        <p>This policy explains what {site.name} collects, why, and the choices you have.</p>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: your name, email address and password (stored only as a secure hash).</li>
          <li>The photo you upload when you register. It is shown on your student or instructor ID card.</li>
          <li>Your learning activity: lessons completed, assessment attempts and scores, peer reviews you give, and certificates issued.</li>
          <li>Messages you send us through the contact form.</li>
          <li>Basic usage statistics, only if you accept analytics cookies.</li>
        </ul>
        <h2>How we use it</h2>
        <ul>
          <li>To run your account, track progress and issue certificates and ID cards.</li>
          <li>To let anyone verify a certificate by its number. A certificate shows your name, the course and the date.</li>
          <li>To answer your messages and keep the platform secure.</li>
        </ul>
        <h2>What we do not do</h2>
        <p>We do not sell your personal information. All courses are free, so we do not collect payment details.</p>
        <h2>Sharing</h2>
        <p>We share data only with the services that run the platform (hosting, database and email) and when the law requires it.</p>
        <h2>Your choices</h2>
        <ul>
          <li>You can ask us to correct or delete your account and data.</li>
          <li>You can decline analytics cookies in the cookie banner at any time.</li>
        </ul>
        <h2>Keeping data safe</h2>
        <p>Data is protected with access controls, encrypted connections and regular backups. No system is perfectly secure, so please use a strong, unique password.</p>
        <h2>Children</h2>
        <p>{site.name} is not directed at children under 13. If you believe a child has registered, contact us and we will delete the account.</p>
        <h2>Contact</h2>
        <p>Use our <Link href="/contact">contact form</Link>{site.email ? <> or email <a href={`mailto:${site.email}`}>{site.email}</a></> : null}.</p>
      </Prose>
    </PageShell>
  );
}
