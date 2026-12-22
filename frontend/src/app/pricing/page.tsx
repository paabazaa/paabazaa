import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Pricing', description: 'Every LearnHub course is free.' };

export default function Page() {
  return (
    <PageShell title="Pricing">
      <Prose updated="December 22, 2026">
        <p><strong>Everything is free.</strong> Every course, assessment and certificate on {site.name} costs nothing.</p>
        <ul>
          <li>No credit card needed.</li>
          <li>Both certificates (Completion and satisfied) are included.</li>
          <li>Your student ID is included.</li>
        </ul>
        <p><Link href="/register">Create your free account</Link> · <Link href="/courses">Browse courses</Link></p>
      </Prose>
    </PageShell>
  );
}
