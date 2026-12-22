import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create your free account',
  description: 'Join LearnHub for free. Upload your photo, get your student ID and start learning today.',
  openGraph: { title: 'Create your free account', description: 'Join LearnHub for free. Upload your photo, get your student ID and start learning today.' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
