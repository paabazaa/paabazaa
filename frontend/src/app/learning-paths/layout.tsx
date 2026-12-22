import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Learning paths',
  description: 'Follow a guided sequence of free courses to reach a career goal.',
  openGraph: { title: 'Learning paths', description: 'Follow a guided sequence of free courses to reach a career goal.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
