'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Category, Course, PaginatedResponse } from '@/types';

function Content() {
  const { slug } = useParams<{ slug: string }>();
  const category = useApi<Category>(`/categories/${slug}`);
  const courses = useApi<PaginatedResponse<Course>>(`/categories/${slug}/courses?per_page=50`);
  const list = courses.data?.data.filter((c) => c.status === 'published');

  return (
    <PageShell title={category.data?.name ?? 'Category'} intro={category.data?.description ?? undefined}>
      {list?.length ? (
        <CardGrid>
          {list.map((c) => (
            <CardLink key={c.id} href={`/courses/${c.slug}`} title={c.title} text={c.short_description} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={courses.loading} error={courses.error} empty="No courses in this category yet." />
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
