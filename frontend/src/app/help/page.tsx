import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Help Center', description: 'Answers and support for learners and instructors.' };

export default function HelpCenterPage() {
  return (
    <PageShell title="Help Center" intro="Find help with your account and courses.">
      <div className="flex flex-wrap gap-4">
        <Link href="/faqs" className="text-primary-600 hover:underline">FAQs</Link>
        <Link href="/forums" className="text-primary-600 hover:underline">Community forums</Link>
        <Link href="/contact" className="text-primary-600 hover:underline">Contact us</Link>
      </div>
    </PageShell>
  );
}
