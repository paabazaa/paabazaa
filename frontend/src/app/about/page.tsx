import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/about');

export default function AboutUsPage() {
  return (
    <PageShell title="About Us" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/courses" className="text-primary-600 hover:underline">Browse courses</Link>
      </div>
    </PageShell>
  );
}
