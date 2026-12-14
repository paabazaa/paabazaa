'use client';

import { useState } from 'react';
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
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ user: User; token: string }>('/auth/register', form);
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
      <form onSubmit={submit} className="max-w-md space-y-4">
        <Input label="Full name" type="text" autoComplete="name" required value={form.name} onChange={set('name')} />
        <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        <Input label="Password" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />
        <Input label="Confirm password" type="password" autoComplete="new-password" required value={form.password_confirmation} onChange={set('password_confirmation')} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy} className="w-full">Create your account</Button>
        <p className="text-sm">
          <Link href="/login" className="text-primary-600 hover:underline">Already have an account? Sign in</Link>
        </p>
      </form>
    </PageShell>
  );
}
