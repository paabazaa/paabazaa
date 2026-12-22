import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Course details',
  description: 'See the lessons, requirements and certificate details for this free course.',
  openGraph: { title: 'Course details', description: 'See the lessons, requirements and certificate details for this free course.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
