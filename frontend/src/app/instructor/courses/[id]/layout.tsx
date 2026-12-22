import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Edit course',
  description: 'Edit your course.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
