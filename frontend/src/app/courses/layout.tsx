import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Browse free courses',
  description: 'Explore free expert-led courses across every subject and start learning today.',
  openGraph: { title: 'Browse free courses', description: 'Explore free expert-led courses across every subject and start learning today.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
