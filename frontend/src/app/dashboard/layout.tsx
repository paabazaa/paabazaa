import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My learning',
  description: 'Your courses, progress, certificates and student ID.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
