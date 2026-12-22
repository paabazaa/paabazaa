import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Course',
  description: 'Continue your course.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
