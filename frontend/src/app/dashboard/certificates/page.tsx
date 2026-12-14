'use client';

import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Certificate, PaginatedResponse } from '@/types';

export default function MyCertificatesPage() {
  const { data, loading, error } = useApi<PaginatedResponse<Certificate>>('/certificates');

  return (
    <PageShell title="My certificates">
      {data?.data.length ? (
        <CardGrid>
          {data.data.map((c) => (
            <CardLink key={c.id} href={`/certificates/${c.id}`} title={c.course_title} text={c.certificate_number} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="You have no certificates yet." />
      )}
    </PageShell>
  );
}
