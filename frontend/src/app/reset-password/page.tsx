'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

function ResetForm() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const email = params.get('email') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!token || !email) {
    return <p className="max-w-md text-sm">This reset link is incomplete. <Link href="/forgot-password" className="text-primary-600 hover:underline">Request a new one</Link>.</p>;
  }
  if (done) {
    return <p role="status" className="max-w-md text-sm">Your password has been changed. <Link href="/login" className="text-primary-600 hover:underline">Sign in</Link>.</p>;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { setError('Use at least 8 characters, with letters and numbers.'); return; }
    if (password !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, email, password, password_confirmation: confirm });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-4">
      <Input label="New password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <Input label="Confirm new password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit" isLoading={busy} className="w-full">Change password</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <PageShell title="Choose a new password">
      <Suspense fallback={null}><ResetForm /></Suspense>
    </PageShell>
  );
}
