import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Search courses',
  description: 'Search every free course, instructor and topic on LearnHub.',
  openGraph: { title: 'Search courses', description: 'Search every free course, instructor and topic on LearnHub.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
