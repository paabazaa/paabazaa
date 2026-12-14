'use client';

import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Course, Enrollment } from '@/types';

function Content() {
  const { courseSlug } = useParams<{ courseSlug: string }>();
  const router = useRouter();
  const { data, loading, error } = useApi<{ course: Course; enrollment: Enrollment | null }>(`/courses/${courseSlug}`);
  const lessons = data?.course.modules?.flatMap((m) => m.lessons ?? []) ?? [];
  const lesson = lessons.find((l) => l.id === data?.enrollment?.last_lesson_id) ?? lessons[0];
  // Must match how the lesson page matches its URL.
  const target = lesson && `/learn/${courseSlug}/${lesson.title.toLowerCase().replace(/\s+/g, '-')}`;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  return (
    <PageShell title={data?.course.title ?? 'Course'}>
      <Status loading={loading || !!target} error={error} empty="This course has no lessons yet." />
      <Link href={`/courses/${courseSlug}`} className="mt-4 inline-block text-primary-600 hover:underline">Back to course</Link>
    </PageShell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
