'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { Category, Course } from '@/types';

const field = 'w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm dark:border-neutral-600 dark:bg-neutral-900';

export default function CreateCoursePage() {
  const router = useRouter();
  const categories = useApi<Category[]>('/categories');
  const [form, setForm] = useState({
    title: '', short_description: '', description: '', category_id: '', level: 'beginner', price_type: 'free', price: '', passing_score: '80', conditional_pass_policy: 'reassessment',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post<Course>('/instructor/courses', { ...form, passing_score: Number(form.passing_score), price_type: 'free', price: null });
      router.push(`/instructor/courses/${res.data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <PageShell title="Create a course">
      <form onSubmit={submit} className="max-w-2xl space-y-4">
        <Input label="Title" required maxLength={255} value={form.title} onChange={set('title')} />
        <Input label="Short description" required maxLength={500} value={form.short_description} onChange={set('short_description')} />
        <label className="block text-sm font-medium">Description
          <textarea className={field} rows={6} required value={form.description} onChange={set('description')} />
        </label>
        <label className="block text-sm font-medium">Category
          <select className={field} required value={form.category_id} onChange={set('category_id')}>
            <option value="">Choose a category</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Level
          <select className={field} value={form.level} onChange={set('level')}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>
        <label className="block text-sm font-medium">Overall passing grade (%)
          <input type="number" min={50} max={100} required className={field} value={form.passing_score} onChange={set('passing_score')} />
          <span className="mt-1 block text-xs font-normal text-slate-500">The standard is 80%. 90% and above is a distinction.</span>
        </label>
        <label className="block text-sm font-medium">Learners between 70% and the passing grade
          <select className={field} value={form.conditional_pass_policy} onChange={set('conditional_pass_policy')}>
            <option value="reassessment">Must be reassessed (no certificate yet)</option>
            <option value="conditional_pass">Conditional pass (certificate issued)</option>
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy}>Create course</Button>
      </form>
    </PageShell>
  );
}
