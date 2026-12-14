'use client';

import { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Status } from '@/components/Status';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { Course } from '@/types';

function Content() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApi<Course>(`/instructor/courses/${id}`);
  const [message, setMessage] = useState('');

  const submitForReview = async () => {
    try {
      const res = await api.post(`/instructor/courses/${id}/publish`);
      setMessage(res.message ?? 'Submitted');
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  return (
    <PageShell title={data?.title ?? 'Manage course'} intro={data ? `Status: ${data.status}` : undefined}>
      {data ? (
        <div className="space-y-6">
          <p>{data.description}</p>
          <div>
            <h2 className="mb-2 text-xl font-semibold">Modules and lessons</h2>
            {data.modules?.length ? (
              data.modules.map((m) => (
                <div key={m.id} className="mb-3">
                  <h3 className="font-medium">{m.title}</h3>
                  <ul className="ml-5 list-disc">{m.lessons?.map((l) => <li key={l.id}>{l.title}</li>)}</ul>
                </div>
              ))
            ) : (
              <p className="text-slate-500">No modules yet. Editing lessons from this page is not built yet.</p>
            )}
          </div>
          {data.status === 'draft' && <Button onClick={submitForReview}>Submit for review</Button>}
          {message && <p role="status">{message}</p>}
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
