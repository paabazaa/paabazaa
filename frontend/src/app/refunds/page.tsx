import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Refund Policy', description: 'LearnHub courses are free, so there is nothing to refund.' };

export default function Page() {
  return (
    <PageShell title="Refund Policy">
      <Prose updated="December 22, 2026">
        <p>Every course on {site.name} is free, and we do not take payments, so there is nothing to refund.</p>
        <p>If we ever add paid options, this page will explain refunds before you can pay for anything.</p>
        <p><Link href="/courses">Browse free courses</Link></p>
      </Prose>
    </PageShell>
  );
}
