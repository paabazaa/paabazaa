import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Enterprise', description: 'LearnHub for teams and organisations.' };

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
