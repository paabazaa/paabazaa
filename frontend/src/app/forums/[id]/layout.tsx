import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Forum discussion',
  description: 'Read and join this learner discussion.',
  openGraph: { title: 'Forum discussion', description: 'Read and join this learner discussion.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
