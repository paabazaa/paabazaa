import { pageMetadata } from '@/lib/seo';
export const metadata = pageMetadata('/instructors');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
