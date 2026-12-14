'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Status } from '@/components/Status';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { Course, PaginatedResponse } from '@/types';

function Content() {
  const status = useSearchParams().get('status');
  const { data, loading, error } = useApi<PaginatedResponse<Course>>(
    `/admin/courses?per_page=50${status ? `&status=${encodeURIComponent(status)}` : ''}`
  );
  const [done, setDone] = useState<Record<number, string>>({});
  const [actionError, setActionError] = useState('');

  const review = async (id: number, action: 'approve' | 'reject') => {
    try {
      const res = await api.put(`/admin/courses/${id}/${action}`);
      setDone((d) => ({ ...d, [id]: res.message ?? 'Done' }));
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <PageShell title={status === 'pending_review' ? 'Courses awaiting review' : 'All courses'}>
      {actionError && <p role="alert" className="mb-4 text-red-600">{actionError}</p>}
      {data?.data.length ? (
        <ul className="divide-y">
          {data.data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <Link href={`/courses/${c.slug}`} className="flex-1 font-medium hover:underline">{c.title}</Link>
              <span className="text-sm text-slate-500">{done[c.id] ?? c.status}</span>
              {c.status === 'pending_review' && !done[c.id] && (
                <>
                  <Button size="sm" onClick={() => review(c.id, 'approve')}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => review(c.id, 'reject')}>Reject</Button>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Status loading={loading} error={error} empty="No courses found." />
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
