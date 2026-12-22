import type { Metadata } from 'next';
import { fetchPublic, fitDescription, make } from '@/lib/seo';

type Course = { title: string; short_description: string | null; has_certificate?: boolean };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await fetchPublic<Course>(`/courses/${encodeURIComponent(slug)}`);
  const name = course?.title || slug.replace(/-/g, ' ');
  const filler = course?.has_certificate
    ? 'This free LearnHub course has lessons, graded assessments and a verified certificate.'
    : 'This is a free LearnHub course with lessons and assessments.';
  return make(`/courses/${slug}`, name, fitDescription(course?.short_description || `Learn ${name} on LearnHub.`, filler));
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
