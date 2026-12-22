import { PageShell } from '@/components/layout/PageShell';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/blog');

export default function BlogPage() {
  return (
    <PageShell title="Blog" intro="This page is being written. Please check back soon." />
  );
}
