import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Course analytics',
  description: 'See how learners are doing in your courses.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
