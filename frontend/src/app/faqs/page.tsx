import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/faqs');

export default function FaqsPage() {
  return (
    <PageShell title="FAQs" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/help" className="text-primary-600 hover:underline">Help Center</Link>
      </div>
    </PageShell>
  );
}
