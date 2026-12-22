import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin: users',
  description: 'Manage all users.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
