'use client';

import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Course, PaginatedResponse } from '@/types';

export default function InstructorCoursesPage() {
  const { data, loading, error } = useApi<PaginatedResponse<Course>>('/instructor/courses?per_page=50');

  return (
    <PageShell title="My courses">
      <Link href="/instructor/courses/create" className="btn-primary mb-6 inline-flex">Create course</Link>
      {data?.data.length ? (
        <CardGrid>
          {data.data.map((c) => (
            <CardLink key={c.id} href={`/instructor/courses/${c.id}`} title={c.title} text={c.status} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="You have not created any courses yet." />
      )}
    </PageShell>
  );
}
