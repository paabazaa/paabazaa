'use client';

import { PageShell } from '@/components/layout/PageShell';
import { Card, CardContent } from '@/components/ui/Card';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';

export default function InstructorAnalyticsPage() {
  const { data, loading, error } = useApi<Record<string, number>>('/instructor/analytics/overview');

  return (
    <PageShell title="Analytics">
      {data ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {Object.entries(data).map(([key, value]) => (
            <Card key={key}>
              <CardContent>
                <p className="text-sm capitalize text-slate-500">{key.replace(/_/g, ' ')}</p>
                <p className="text-2xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Status loading={loading} error={error} />
      )}
    </PageShell>
  );
}
