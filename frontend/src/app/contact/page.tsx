import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Contact Us' };

export default function ContactUsPage() {
  return (
    <PageShell title="Contact Us" intro="This page is being written. Please check back soon.">
      <div className="flex flex-wrap gap-4">
        <Link href="/help" className="text-primary-600 hover:underline">Help Center</Link>
      </div>
    </PageShell>
  );
}
