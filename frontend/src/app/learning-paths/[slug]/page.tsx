'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { LearningPath } from '@/types';

function Content() {
  const { slug } = useParams<{ slug: string }>();
  const { data, loading, error } = useApi<LearningPath>(`/learning-paths/${slug}`);

  return (
    <PageShell title={data?.title ?? 'Learning path'} intro={data?.description}>
      {data?.courses?.length ? (
        <CardGrid>
          {data.courses.map((c) => (
            <CardLink key={c.id} href={`/courses/${c.slug}`} title={c.title} text={c.short_description} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="No courses in this path yet." />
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
