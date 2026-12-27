'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Enter a valid email address, like name@example.com.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell title="Reset your password">
      {done ? (
        <p role="status" className="max-w-md text-sm">If an account exists for that email, a reset link is on its way. The link expires after a short time.</p>
      ) : (
        <form onSubmit={submit} noValidate className="max-w-md space-y-4">
          <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" isLoading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="mt-4 text-sm"><Link href="/login" className="text-primary-600 hover:underline">Back to sign in</Link></p>
    </PageShell>
  );
}
