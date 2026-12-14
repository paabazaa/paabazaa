'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Course, PaginatedResponse } from '@/types';

function Content() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApi<PaginatedResponse<Course>>(`/courses?instructor=${encodeURIComponent(id)}&per_page=50`);

  return (
    <PageShell title={data?.data[0]?.instructor?.name ?? 'Instructor'} intro="Courses by this instructor">
      {data?.data.length ? (
        <CardGrid>
          {data.data.map((c) => (
            <CardLink key={c.id} href={`/courses/${c.slug}`} title={c.title} text={c.short_description} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="No published courses yet." />
      )}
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
