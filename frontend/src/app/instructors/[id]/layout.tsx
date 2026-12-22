import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Instructor profile',
  description: 'Read about this instructor and see the courses they teach.',
  openGraph: { title: 'Instructor profile', description: 'Read about this instructor and see the courses they teach.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
