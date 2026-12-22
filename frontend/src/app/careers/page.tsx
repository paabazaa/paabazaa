import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/careers');

export default function CareersPage() {
  return (
    <PageShell title="Careers" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/contact" className="text-primary-600 hover:underline">Contact us</Link>
      </div>
    </PageShell>
  );
}
