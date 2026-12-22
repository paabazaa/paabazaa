import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { pages } from '@/lib/seo';
import lastmod from '@/lib/lastmod.json';

type Row = { slug?: string; updated_at?: string };

async function list(path: string): Promise<Row[]> {
  try {
    const api = `${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/(api\/?)?$/, '')}/api`;
    const res = await fetch(`${api}${path}`, { headers: { Accept: 'application/json' }, next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const json = await res.json();
    const data = json?.data;
    return Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const dates = lastmod as Record<string, string>;
  // Only indexable pages with a recorded date are listed; pages marked noindex stay out.
  const fixed = Object.keys(pages)
    .filter((path) => !pages[path].noindex && dates[path])
    .map((path) => ({
      url: path === '/' ? `${site.url}/` : `${site.url}${path}`,
      lastModified: dates[path],
      changeFrequency: (path === '/' || path === '/courses' ? 'daily' : 'monthly') as 'daily' | 'monthly',
      priority: path === '/' ? 1 : path === '/courses' ? 0.9 : 0.6,
    }));

  const [courses, categories, paths] = await Promise.all([
    list('/courses?per_page=100'),
    list('/categories'),
    list('/learning-paths'),
  ]);
  const dynamic = (prefix: string, rows: Row[]) =>
    rows.filter((r) => r.slug).map((r) => ({
      url: `${site.url}${prefix}/${r.slug}`,
      lastModified: r.updated_at || dates['/'],
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));

  return [...fixed, ...dynamic('/courses', courses), ...dynamic('/categories', categories), ...dynamic('/learning-paths', paths)];
}
