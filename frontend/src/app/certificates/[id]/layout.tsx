import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Your certificate',
  description: 'View your LearnHub certificate.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
