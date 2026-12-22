import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';

export const metadata: Metadata = { title: 'Thank you', robots: { index: false, follow: false } };

export default function ThankYou() {
  return (
    <PageShell title="Thank you!" intro="We have your message and will reply by email as soon as we can.">
      <div className="flex flex-wrap gap-4">
        <Link href="/courses" className="btn-primary inline-flex">Browse courses</Link>
        <Link href="/" className="btn-outline inline-flex">Back to home</Link>
      </div>
    </PageShell>
  );
}
