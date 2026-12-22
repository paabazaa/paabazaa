import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Course categories',
  description: 'Browse free courses by category and find the right subject for you.',
  openGraph: { title: 'Course categories', description: 'Browse free courses by category and find the right subject for you.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
