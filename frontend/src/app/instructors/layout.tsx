import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Our instructors',
  description: 'Meet the expert instructors who teach on LearnHub.',
  openGraph: { title: 'Our instructors', description: 'Meet the expert instructors who teach on LearnHub.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
