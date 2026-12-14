'use client';

import { PageShell } from '@/components/layout/PageShell';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { PaginatedResponse, User } from '@/types';

export default function AdminUsersPage() {
  const { data, loading, error } = useApi<PaginatedResponse<User>>('/admin/users?per_page=50');

  return (
    <PageShell title="All users">
      {data?.data.length ? (
        <ul className="divide-y">
          {data.data.map((u) => (
            <li key={u.id} className="py-3">{u.name} · {u.email} · {u.role?.display_name}</li>
          ))}
        </ul>
      ) : (
        <Status loading={loading} error={error} empty="No users found." />
      )}
    </PageShell>
  );
}
