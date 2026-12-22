import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI learning assistant',
  description: 'Get study help from the LearnHub AI assistant.',
  openGraph: { title: 'AI learning assistant', description: 'Get study help from the LearnHub AI assistant.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
