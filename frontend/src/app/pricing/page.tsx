import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Pricing' };

export default function PricingPage() {
  return (
    <PageShell title="Pricing" intro="Each course page shows whether it is free, paid or part of a subscription.">
      <div className="flex flex-wrap gap-4">
        <Link href="/courses" className="text-primary-600 hover:underline">Browse courses</Link>
      </div>
    </PageShell>
  );
}
