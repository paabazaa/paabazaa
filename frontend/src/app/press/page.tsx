import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/press');

export default function PressPage() {
  return (
    <PageShell title="Press" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/contact" className="text-primary-600 hover:underline">Contact us</Link>
      </div>
    </PageShell>
  );
}
