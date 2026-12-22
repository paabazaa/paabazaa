import type { Metadata } from 'next';
import { fetchPublic, fitDescription, make } from '@/lib/seo';

type Path = { title: string; description: string | null };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const path = await fetchPublic<Path>(`/learning-paths/${encodeURIComponent(slug)}`);
  const name = path?.title || slug.replace(/-/g, ' ');
  return make(`/learning-paths/${slug}`, `${name} learning path`, fitDescription(path?.description || `Follow the ${name} learning path on LearnHub.`, `Follow this guided learning path of free LearnHub courses, one step at a time.`));
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
