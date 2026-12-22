import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { ContactForm } from '@/components/ContactForm';
import { site } from '@/lib/site';

export const metadata = { title: 'Contact Us', description: 'Get in touch with the LearnHub team.' };

export default function ContactUsPage() {
  return (
    <PageShell title="Contact Us" intro="Send us a message and we will reply by email.">
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <ContactForm />
        <aside className="space-y-3 text-sm text-slate-700 dark:text-slate-300" aria-label="Contact details">
          {site.email && <p><strong>Email</strong><br /><a className="text-primary-600 underline" href={`mailto:${site.email}`}>{site.email}</a></p>}
          {site.phone && <p><strong>Phone</strong><br /><a className="text-primary-600 underline" href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></p>}
          {site.address && <p><strong>Address</strong><br />{site.address}</p>}
          <p><strong>Looking for answers?</strong><br /><Link href="/faqs" className="text-primary-600 underline">FAQs</Link> · <Link href="/help" className="text-primary-600 underline">Help Center</Link></p>
        </aside>
      </div>
    </PageShell>
  );
}
