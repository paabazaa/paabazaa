import type { MetadataRoute } from 'next';
import { site, publicRoutes } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: path === '' || path === '/courses' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : path === '/courses' ? 0.9 : 0.6,
  }));
}
