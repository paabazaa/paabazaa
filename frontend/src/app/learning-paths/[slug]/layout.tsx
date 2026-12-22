import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Learning path',
  description: 'See every course in this guided learning path.',
  openGraph: { title: 'Learning path', description: 'See every course in this guided learning path.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
