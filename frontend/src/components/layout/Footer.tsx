import { CurrentYear } from '@/components/CurrentYear';
import Link from 'next/link';
import { site } from '@/lib/site';

const footerLinks = {
  product: [
    { name: 'Courses', href: '/courses' },
    { name: 'Learning Paths', href: '/learning-paths' },
    { name: 'Categories', href: '/categories' },
    { name: 'Instructors', href: '/instructors' },
    { name: 'Enterprise', href: '/enterprise' },
    { name: 'Pricing', href: '/pricing' },
  ],
  company: [
    { name: 'About Us', href: '/about' },
    { name: 'Careers', href: '/careers' },
    { name: 'Blog', href: '/blog' },
    { name: 'Press', href: '/press' },
    { name: 'Affiliates', href: '/affiliates' },
  ],
  support: [
    { name: 'Help Center', href: '/help' },
    { name: 'Contact Us', href: '/contact' },
    { name: 'FAQs', href: '/faqs' },
    { name: 'Community', href: '/community' },
    { name: 'Accessibility', href: '/accessibility' },
  ],
  legal: [
    { name: 'Privacy Policy', href: '/privacy' },
    { name: 'Terms of Service', href: '/terms' },
    { name: 'Cookie Policy', href: '/cookies' },
    { name: 'Refund Policy', href: '/refunds' },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-slate-950" role="contentinfo">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-6">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-slate-50" aria-label="LearnHub Home">
              <svg className="h-8 w-8 text-primary-600" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect width="32" height="32" rx="8" className="fill-current" />
                <path d="M8 12h16M8 16h12M8 20h8" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <span>LearnHub</span>
            </Link>
            <p className="mt-4 text-body text-slate-600 dark:text-slate-400 max-w-xs">
              Master in-demand skills with expert-led courses. Join millions of learners worldwide and advance your career.
            </p>
            {(site.email || site.phone || site.address) && (
              <address className="mt-6 space-y-1 text-sm not-italic text-slate-600 dark:text-slate-400">
                {site.email && <p><a className="hover:text-primary-600" href={`mailto:${site.email}`}>{site.email}</a></p>}
                {site.phone && <p><a className="hover:text-primary-600" href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></p>}
                {site.address && <p>{site.address}</p>}
              </address>
            )}
          </div>

          {/* Product */}
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-50">Product</h4>
            <ul className="mt-4 space-y-3" role="list">
              {footerLinks.product.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 text-sm transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-50">Company</h4>
            <ul className="mt-4 space-y-3" role="list">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 text-sm transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-50">Support</h4>
            <ul className="mt-4 space-y-3" role="list">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 text-sm transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-50">Legal</h4>
            <ul className="mt-4 space-y-3" role="list">
              {footerLinks.legal.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 text-sm transition-colors">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-neutral-200 pt-8 md:flex-row dark:border-neutral-800">
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            © <CurrentYear /> LearnHub. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-sm">
            <span className="text-slate-500 dark:text-slate-400">Made with care for learners worldwide</span>
          </div>
        </div>
      </div>
    </footer>
  );
}