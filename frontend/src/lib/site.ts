/** One place for the site's name, address and contact details. Contact details come from env vars so no placeholder ever shows. */
export const site = {
  name: 'LearnHub',
  url: (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  description: 'Learn from expert instructors with free courses, graded assessments and verified certificates. Create your free LearnHub account and start today.',
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '',
  address: process.env.NEXT_PUBLIC_CONTACT_ADDRESS || '',
  gaId: process.env.NEXT_PUBLIC_GA_ID || '',
};

/** Public pages that belong in the sitemap. */
export const publicRoutes = [
  '', '/courses', '/categories', '/learning-paths', '/instructors', '/search', '/about', '/contact', '/faqs', '/help',
  '/community', '/blog', '/careers', '/press', '/enterprise', '/pricing', '/accessibility',
  '/privacy', '/terms', '/cookies', '/refunds',
];
