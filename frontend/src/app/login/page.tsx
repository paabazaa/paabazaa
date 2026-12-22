'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { User } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) fe.email = 'Enter a valid email address, like name@example.com.';
    if (!form.password) fe.password = 'Enter your password.';
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ user: User; token: string }>('/auth/login', form);
      api.setToken(res.data.token);
      const role = res.data.user.role?.name;
      router.push(role === 'admin' ? '/admin' : role === 'instructor' ? '/instructor' : '/dashboard');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <PageShell title="Sign in">
      <form onSubmit={submit} noValidate className="max-w-md space-y-4">
        <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={fieldErrors.email} />
        <Input label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={set('password')} error={fieldErrors.password} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy} className="w-full">Sign in</Button>
        <p className="text-sm">
          <Link href="/register" className="text-primary-600 hover:underline">New here? Create an account</Link>
        </p>
      </form>
    </PageShell>
  );
}
