import { make } from '@/lib/seo';

// Certificate pages belong to individual learners, so they are kept out of search results.
export const metadata = make('/verify', 'Verify a certificate', 'Check that a LearnHub certificate is genuine by entering its certificate number or scanning the QR code printed on the certificate.', { noindex: true, canonical: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
