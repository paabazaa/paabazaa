import type { Metadata } from 'next';
import { site } from '@/lib/site';

const SUFFIX = ' | ' + site.name;
export const OG_IMAGE = {
  url: `${site.url}/og-image.png`,
  width: 1200,
  height: 630,
  alt: 'PAABAZAA: free expert-led online courses with verified certificates',
};

type PageInfo = { title: string; description: string; noindex?: boolean };

/** Titles stay short enough that "title | PAABAZAA" is at most 60 characters. Descriptions are 120 to 160 characters. */
export const pages: Record<string, PageInfo> = {
  '/': {
    title: 'PAABAZAA - Your Gateway to Professional Skills',
    description: 'Learn from expert instructors with free courses, graded assessments and verified certificates. Create your free PAABAZAA account and start today.',
  },
  '/courses': { title: 'Browse free courses', description: 'Browse every free PAABAZAA course. Filter by category and level, then start learning and earn a verified certificate when you finish.' },
  '/categories': { title: 'Course categories', description: 'Explore PAABAZAA courses by subject. Pick a category to see all of its free courses, each taught by an expert instructor on the platform.' },
  '/learning-paths': { title: 'Learning paths', description: 'Follow a PAABAZAA learning path: a guided sequence of free courses that takes you step by step towards a skill or career goal.' },
  '/instructors': { title: 'Our instructors', description: 'Meet the expert instructors who teach on PAABAZAA, and browse the free courses each of them has published for learners on the platform.' },
  '/search': { title: 'Search courses', description: 'Search PAABAZAA for courses, learning paths and instructors. Find the free course that fits the skill you want to learn next.' },
  '/ai': { title: 'AI learning tools', description: 'Use the PAABAZAA AI learning tools to build a study plan and practise with questions that match the courses you are taking.', noindex: true },
  '/forums': { title: 'Community forums', description: 'Ask questions and share answers with other PAABAZAA learners in the community forums. Sign in to take part in a discussion.', noindex: true },
  '/register': { title: 'Create your free account', description: 'Create your free PAABAZAA account with your photo. You get a student ID, free courses, graded assessments and verified certificates.' },
  '/forgot-password': { title: 'Reset your password', description: 'Request a link to reset your PAABAZAA password. Enter the email address of your account and we will send you instructions to choose a new one.', noindex: true },
  '/reset-password': { title: 'Choose a new password', description: 'Choose a new password for your PAABAZAA account using the link we emailed you. Use at least eight characters with letters and numbers.', noindex: true },
  '/login': { title: 'Sign in', description: 'Sign in to your PAABAZAA account to continue your free courses, check your progress and view your certificates and student ID.', noindex: true },
  '/about': { title: 'About PAABAZAA', description: 'PAABAZAA is an online learning platform where every course is free, with graded assessments, verified certificates and student IDs.', noindex: true },
  '/contact': { title: 'Contact us', description: 'Send the PAABAZAA team a message with your question or feedback. Fill in the contact form and we will reply to you by email as soon as we can.' },
  '/faqs': { title: 'FAQs', description: 'Frequently asked questions about PAABAZAA: free courses, certificates, assessments and your account. Answers are on their way.', noindex: true },
  '/help': { title: 'Help Center', description: 'Get help with PAABAZAA. Find support for learners and instructors, or contact the team if you cannot find what you need.' },
  '/community': { title: 'Community', description: 'Join the PAABAZAA community. Learn alongside other students, share what you know and get help from instructors and classmates.' },
  '/blog': { title: 'Blog', description: 'News and learning tips from the PAABAZAA team. The first posts are being written, so please check back soon for updates.', noindex: true },
  '/careers': { title: 'Careers', description: 'Work with PAABAZAA. Roles and details about joining the team are being written, so please check back again soon for any openings we post.', noindex: true },
  '/press': { title: 'Press', description: 'Press information about PAABAZAA. Details for journalists and media are being written, so please check back soon for updates.', noindex: true },
  '/enterprise': { title: 'PAABAZAA for Enterprise', description: 'PAABAZAA for teams and organisations. Find out how your company can use free courses, assessments and certificates for training.' },
  '/affiliates': { title: 'Affiliates', description: 'PAABAZAA partner programme details are being written. Because every course on the platform is free, there are no paid referrals at this time.', noindex: true },
  '/pricing': { title: 'Pricing: every course is free', description: 'Every PAABAZAA course, assessment and certificate is free. There is no credit card, no subscription and nothing to pay, now or later.' },
  '/accessibility': { title: 'Accessibility', description: 'How PAABAZAA is built to be accessible, what we do for screen reader and keyboard users, and how to report a problem you find.' },
  '/privacy': { title: 'Privacy Policy', description: 'How PAABAZAA collects, uses, shares and protects your information, how long we keep it, how to delete your account, and your data protection rights.' },
  '/terms': { title: 'Terms of Service', description: 'The rules for using PAABAZAA: your account, free courses, certificates and IDs, acceptable use and what to expect from us.' },
  '/cookies': { title: 'Cookie Policy', description: 'Which cookies and browser storage PAABAZAA uses, what analytics we load only if you accept, and how to change your choice.' },
  '/refunds': { title: 'Refund Policy', description: 'Every PAABAZAA course is free and we take no payments, so there is nothing to refund. Read what happens if that ever changes.' },
};

export function canonicalFor(path: string): string {
  return path === '/' ? `${site.url}/` : `${site.url}${path}`;
}

export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[.,;:!?-]+$/, '') + '\u2026';
}

/** Pad or clip a description into the 120-160 character range, using only the filler text given. */
export function fitDescription(text: string, filler: string): string {
  let t = text.replace(/\s+/g, ' ').trim();
  if (t && !/[.!?]$/.test(t)) t += '.';
  if (t.length < 120) t = `${t} ${filler}`.trim();
  if (t.length < 120) t = `${t} Create your free PAABAZAA account to enrol and start learning today.`;
  return clip(t, 160);
}

export function make(path: string, title: string, description: string, opts: { noindex?: boolean; canonical?: boolean } = {}): Metadata {
  const url = canonicalFor(path);
  const short = clip(title, 60 - SUFFIX.length);
  const full = `${short}${SUFFIX}`;
  return {
    title: path === '/' ? { absolute: title } : short,
    description,
    alternates: opts.canonical === false ? undefined : { canonical: url },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
    openGraph: { type: 'website', siteName: site.name, locale: 'en_US', url, title: path === '/' ? title : full, description, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title: path === '/' ? title : full, description, images: [OG_IMAGE.url] },
  };
}

export function pageMetadata(path: string): Metadata {
  const p = pages[path];
  if (!p) throw new Error(`No SEO entry for ${path}`);
  return make(path, p.title, p.description, { noindex: p.noindex });
}

const API = `${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/(api\/?)?$/, '')}/api`;

/** Read public data for page titles. Returns null if the backend cannot be reached. */
export async function fetchPublic<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json' }, next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data ?? null) as T | null;
  } catch {
    return null;
  }
}
