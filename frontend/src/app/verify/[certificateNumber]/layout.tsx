import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verify a certificate',
  description: 'Check that a LearnHub certificate is genuine.',
  openGraph: { title: 'Verify a certificate', description: 'Check that a LearnHub certificate is genuine.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
