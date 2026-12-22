import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <PageShell title="404: page not found" intro="The page you are looking for does not exist or has moved.">
      <div className="flex flex-wrap gap-4">
        <Link href="/" className="btn-primary inline-flex">Go to the home page</Link>
        <Link href="/courses" className="btn-outline inline-flex">Browse courses</Link>
        <Link href="/search" className="text-primary-600 hover:underline self-center">Search the site</Link>
      </div>
    </PageShell>
  );
}
