import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Discussion forums',
  description: 'Ask questions and share answers with other learners.',
  openGraph: { title: 'Discussion forums', description: 'Ask questions and share answers with other learners.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
