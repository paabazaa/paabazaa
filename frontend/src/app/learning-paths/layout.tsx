import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/learning-paths');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
