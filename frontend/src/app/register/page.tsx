'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { User } from '@/types';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '' });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  useEffect(() => {
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setError('');
    if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a JPG, PNG or WebP photo.');
      e.target.value = '';
      return setPhoto(null);
    }
    if (file && file.size > 2 * 1024 * 1024) {
      setError('Your photo must be 2 MB or smaller.');
      e.target.value = '';
      return setPhoto(null);
    }
    setPhoto(file);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (form.name.trim().length < 2) fe.name = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) fe.email = 'Enter a valid email address, like name@example.com.';
    if (form.password.length < 8) fe.password = 'Use at least 8 characters.';
    if (form.password_confirmation !== form.password) fe.password_confirmation = 'The two passwords do not match.';
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0) return;
    if (!photo) {
      setError('Please upload a clear photo of yourself. It is shown on your ID card.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      body.append('photo', photo);
      const res = await api.postForm<{ user: User; token: string }>('/auth/register', body);
      api.setToken(res.data.token);
      // Ask the backend to email a verification link; sign-in requires a verified address.
      await api.post('/auth/email/verify').catch(() => undefined);
      const role = res.data.user.role?.name;
      router.push(role === 'admin' ? '/admin' : role === 'instructor' ? '/instructor' : '/dashboard');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <PageShell title="Create your account">
      <form onSubmit={submit} noValidate className="max-w-md space-y-4">
        <Input label="Full name" type="text" autoComplete="name" required value={form.name} onChange={set('name')} error={fieldErrors.name} />
        <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={fieldErrors.email} />
        <Input label="Password" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} error={fieldErrors.password} />
        <Input label="Confirm password" type="password" autoComplete="new-password" required value={form.password_confirmation} onChange={set('password_confirmation')} error={fieldErrors.password_confirmation} />
        <div>
          <label htmlFor="photo" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Your photo <span className="text-slate-500">(shown on your ID card)</span>
          </label>
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-20 items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview ? <img src={preview} alt="Your photo preview" className="h-full w-full object-cover" /> : <span className="text-xs text-slate-500">No photo</span>}
            </div>
            <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" required onChange={pickPhoto} className="text-sm" />
          </div>
          <p className="mt-1 text-xs text-slate-500">A clear face photo, JPG, PNG or WebP, up to 2 MB.</p>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy} className="w-full">Create your account</Button>
        <p className="text-sm">
          <Link href="/login" className="text-primary-600 hover:underline">Already have an account? Sign in</Link>
        </p>
      </form>
    </PageShell>
  );
}
