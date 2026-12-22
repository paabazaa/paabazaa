import type { Metadata } from 'next';
import { fetchPublic, fitDescription, make } from '@/lib/seo';

type Category = { name: string; description: string | null };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = await fetchPublic<Category>(`/categories/${encodeURIComponent(slug)}`);
  const name = cat?.name || slug.replace(/-/g, ' ');
  return make(`/categories/${slug}`, `${name} courses`, fitDescription(cat?.description || `Browse the free ${name} courses on LearnHub.`, `Browse every free ${name} course on LearnHub and start learning today.`));
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
