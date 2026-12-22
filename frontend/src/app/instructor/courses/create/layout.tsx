import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create a course',
  description: 'Create a new free course.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
