import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/enterprise');

export default function EnterprisePage() {
  return (
    <PageShell title="Enterprise" intro="Training for teams and organisations.">
      <div className="flex flex-wrap gap-4">
        <Link href="/courses" className="text-primary-600 hover:underline">Browse courses</Link>
        <Link href="/contact" className="text-primary-600 hover:underline">Contact us</Link>
      </div>
    </PageShell>
  );
}
