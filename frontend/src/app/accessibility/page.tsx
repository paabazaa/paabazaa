import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';

export const metadata = { title: 'Accessibility', description: 'How LearnHub is built to be accessible, and how to report a problem.' };

export default function Page() {
  return (
    <PageShell title="Accessibility">
      <Prose updated="December 22, 2026">
        <p>{site.name} aims to be usable by everyone, including people who use screen readers, keyboards or larger text.</p>
        <h2>What we do</h2>
        <ul>
          <li>A &quot;Skip to main content&quot; link on every page.</li>
          <li>Labelled form fields, with errors announced to screen readers.</li>
          <li>Text alternatives for meaningful images.</li>
          <li>Layouts that adapt to phones, tablets and desktops, and zoom up to 500%.</li>
          <li>Light and dark display, and reduced motion for people who prefer it.</li>
        </ul>
        <h2>Known gaps</h2>
        <p>Some older course materials uploaded by instructors may lack captions or transcripts. We are working with instructors to fix this.</p>
        <h2>Tell us about a problem</h2>
        <p>If something does not work for you, <Link href="/contact">contact us</Link> and say what page you were on. We will reply and fix it.</p>
      </Prose>
    </PageShell>
  );
}
