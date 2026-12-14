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
    title: '', short_description: '', description: '', category_id: '', level: 'beginner', price_type: 'free', price: '',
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
      const res = await api.post<Course>('/instructor/courses', { ...form, price: form.price_type === 'paid' ? form.price : null });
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
        <label className="block text-sm font-medium">Pricing
          <select className={field} value={form.price_type} onChange={set('price_type')}>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="subscription">Subscription</option>
          </select>
        </label>
        {form.price_type === 'paid' && (
          <Input label="Price" type="number" min="0" step="0.01" required value={form.price} onChange={set('price')} />
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy}>Create course</Button>
      </form>
    </PageShell>
  );
}
