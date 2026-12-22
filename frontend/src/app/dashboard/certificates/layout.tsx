import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My certificates',
  description: 'Your Certificates of Completion and satisfied certificates.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
