import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Announcements',
  description: 'Send announcements to your learners.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
