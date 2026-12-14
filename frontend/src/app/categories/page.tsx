'use client';

import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Category } from '@/types';

export default function CategoriesPage() {
  const { data, loading, error } = useApi<Category[]>('/categories');

  return (
    <PageShell title="Categories" intro="Browse courses by subject.">
      {data?.length ? (
        <CardGrid>
          {data.map((c) => (
            <CardLink key={c.id} href={`/categories/${c.slug}`} title={c.name} text={c.description} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="No categories yet." />
      )}
    </PageShell>
  );
}
