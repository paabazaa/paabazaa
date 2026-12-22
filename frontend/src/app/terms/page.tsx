import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Terms of Service', description: 'The rules for using LearnHub.' };

export default function Page() {
  return (
    <PageShell title="Terms of Service">
      <Prose updated="December 22, 2026">
        <p>By creating an account or using {site.name} you agree to these terms.</p>
        <h2>Your account</h2>
        <ul>
          <li>Give accurate information, including a genuine photo of yourself.</li>
          <li>Keep your password private. You are responsible for activity on your account.</li>
          <li>One person, one account.</li>
        </ul>
        <h2>Courses are free</h2>
        <p>All courses are free to join. We may change or remove a course at any time.</p>
        <h2>Certificates and IDs</h2>
        <ul>
          <li>A Certificate of Completion shows your raw score and grade once all course work is finished.</li>
          <li>A satisfied Certificate is issued only when you complete the required lessons, pass the required assessments and meet the course&apos;s overall passing grade.</li>
          <li>Certificates and IDs are personal. Sharing a certificate number lets others verify it. Selling or faking one is not allowed.</li>
        </ul>
        <h2>Acceptable use</h2>
        <ul>
          <li>No cheating, impersonation, harassment or spam.</li>
          <li>Peer reviews must be honest and respectful.</li>
          <li>No attempts to break, overload or scrape the platform.</li>
        </ul>
        <h2>Content</h2>
        <p>Course materials belong to their instructors and {site.name}. You may use them for your own learning, not to resell or republish. Instructors keep the rights to what they upload and give us permission to host it.</p>
        <h2>Ending your access</h2>
        <p>We may suspend or close accounts that break these terms. You can ask us to close yours at any time.</p>
        <h2>No guarantees</h2>
        <p>We work hard to keep {site.name} running, but it is provided as is. To the extent the law allows, we are not liable for indirect losses.</p>
        <h2>Changes</h2>
        <p>If we change these terms we will update the date above. Continuing to use the site means you accept the changes.</p>
        <p><Link href="/privacy">Privacy Policy</Link> · <Link href="/contact">Contact us</Link></p>
      </Prose>
    </PageShell>
  );
}
