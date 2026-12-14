'use client';

import { PageShell } from '@/components/layout/PageShell';
import { CardGrid, CardLink } from '@/components/CardLink';
import { Status } from '@/components/Status';
import { useApi } from '@/lib/useApi';
import { Course, PaginatedResponse, User } from '@/types';

export default function InstructorsPage() {
  // The API has no instructor list, so this is built from the latest published courses.
  const { data, loading, error } = useApi<PaginatedResponse<Course>>('/courses?per_page=50');
  const instructors = new Map<number, User>();
  data?.data.forEach((c) => c.instructor && instructors.set(c.instructor.id, c.instructor));

  return (
    <PageShell title="Instructors" intro="Meet the people teaching our courses.">
      {instructors.size ? (
        <CardGrid>
          {[...instructors.values()].map((i) => (
            <CardLink key={i.id} href={`/instructors/${i.id}`} title={i.name} />
          ))}
        </CardGrid>
      ) : (
        <Status loading={loading} error={error} empty="No instructors yet." />
      )}
    </PageShell>
  );
}
