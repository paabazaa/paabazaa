import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';

export const metadata = { title: 'Community', description: 'Join the LearnHub community of learners.' };

export default function CommunityPage() {
  return (
    <PageShell title="Community" intro="Ask questions and learn with other students.">
      <div className="flex flex-wrap gap-4">
        <Link href="/forums" className="text-primary-600 hover:underline">Go to the forums</Link>
      </div>
    </PageShell>
  );
}
