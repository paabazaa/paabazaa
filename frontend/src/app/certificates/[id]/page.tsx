'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Certificate } from '@/types';

function Content() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApi<Certificate>(`/certificates/${id}`);

  return (
    <PageShell title={data?.course_title ?? 'Certificate'}>
      {data ? (
        <div className="space-y-2">
          <p>Awarded to <strong>{data.student_name}</strong></p>
          <p>Certificate number: {data.certificate_number}</p>
          <p>Issued: {new Date(data.issued_at).toLocaleDateString()}</p>
          <Link href={`/verify/${data.certificate_number}`} className="text-primary-600 hover:underline">Verify this certificate</Link>
        </div>
      ) : (
        <Status loading={loading} error={error} />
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
