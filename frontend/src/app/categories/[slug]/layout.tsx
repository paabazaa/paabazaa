import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Courses in this category',
  description: 'Browse the free courses in this category.',
  openGraph: { title: 'Courses in this category', description: 'Browse the free courses in this category.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
