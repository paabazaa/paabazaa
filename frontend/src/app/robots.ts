import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

// Google and every other crawler may read the public site. Admin, private and API paths are closed to all.
const closed = ['/admin', '/api/', '/private/', '/dashboard', '/instructor', '/learn/', '/assessments/', '/certificates/', '/verify/', '/thank-you', '/login'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: 'Googlebot', allow: '/', disallow: closed },
      { userAgent: '*', allow: '/', disallow: closed },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
