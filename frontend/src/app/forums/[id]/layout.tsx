import { make } from '@/lib/seo';

// Forum threads need a signed-in account, so they are kept out of search results.
export const metadata = make('/forums', 'Forum discussion', 'Read and join this LearnHub learner discussion. Sign in to your account to see the posts and reply to other learners in the forum.', { noindex: true, canonical: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
