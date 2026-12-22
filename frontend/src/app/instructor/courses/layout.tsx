import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My courses',
  description: 'Manage the courses you teach.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
