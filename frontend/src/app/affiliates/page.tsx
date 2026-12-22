import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Affiliates', description: 'LearnHub partner programme.' };

export default function AffiliatesPage() {
  return (
    <PageShell title="Affiliates" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/contact" className="text-primary-600 hover:underline">Contact us</Link>
      </div>
    </PageShell>
  );
}
