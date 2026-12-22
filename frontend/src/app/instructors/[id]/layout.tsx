import type { Metadata } from 'next';
import { fetchPublic, fitDescription, make } from '@/lib/seo';

type CourseList = { data?: { instructor?: { name?: string } }[] } | { instructor?: { name?: string } }[];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const list = await fetchPublic<CourseList>(`/courses?instructor=${encodeURIComponent(id)}&per_page=1`);
  const rows = Array.isArray(list) ? list : list?.data;
  const name = rows?.[0]?.instructor?.name;
  const title = name ? `${name}, instructor` : 'Instructor profile';
  const text = name ? `See the free courses taught by ${name} on LearnHub.` : 'See the free courses taught by this instructor on LearnHub.';
  return make(`/instructors/${id}`, title, fitDescription(text, 'Browse their lessons and start learning today, free of charge, with a verified certificate.'));
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
