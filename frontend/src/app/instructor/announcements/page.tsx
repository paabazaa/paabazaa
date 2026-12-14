'use client';

import { useState } from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { Course, PaginatedResponse } from '@/types';

const field = 'w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm dark:border-neutral-600 dark:bg-neutral-900';

export default function AnnouncementsPage() {
  const courses = useApi<PaginatedResponse<Course>>('/instructor/courses?per_page=50');
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/instructor/courses/${courseId}/announcements`, { title, content });
      setMessage('Announcement posted.');
      setTitle('');
      setContent('');
    } catch (err) {
      setMessage((err as Error).message);
    }
  };

  return (
    <PageShell title="Announcements" intro="Send an update to the students on a course.">
      <form onSubmit={submit} className="max-w-2xl space-y-4">
        <label className="block text-sm font-medium">Course
          <select className={field} required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Choose a course</option>
            {courses.data?.data.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <label className="block text-sm font-medium">Message
          <textarea className={field} rows={5} required value={content} onChange={(e) => setContent(e.target.value)} />
        </label>
        <Button type="submit">Post announcement</Button>
        {message && <p role="status">{message}</p>}
      </form>
    </PageShell>
  );
}
