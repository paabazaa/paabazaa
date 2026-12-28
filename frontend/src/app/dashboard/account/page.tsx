'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

export default function AccountPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmation !== 'DELETE') { setError('Type DELETE in capital letters to confirm.'); return; }
    if (!password) { setError('Enter your password.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.delete('/auth/account', { password, confirmation });
      api.setToken(null);
      router.push('/');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <PageShell title="Account and privacy">
      <div className="max-w-xl space-y-4">
        <h2 className="text-xl font-semibold">Delete my account</h2>
        <p className="text-sm">Deleting your account cannot be undone. We remove your name, email, photo, profile details, notes, notifications and sign-in sessions, and anonymise the rest.</p>
        <ul className="list-disc space-y-1 pl-6 text-sm">
          <li>Certificates already issued stay verifiable with the name, course and date on them.</li>
          <li>Your grades, reviews and forum posts stay, shown as &quot;Deleted user&quot;.</li>
          <li>Payment records, if there are any, are kept as the law requires.</li>
        </ul>
        <p className="text-sm">See the <Link href="/privacy" className="text-primary-600 underline">Privacy Policy</Link> for the full list. Instructors with published courses must unpublish them first. Administrators cannot delete their account here.</p>
        <form onSubmit={remove} noValidate className="space-y-4">
          <Input label="Your password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input label="Type DELETE to confirm" type="text" autoComplete="off" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" isLoading={busy}>Delete my account</Button>
        </form>
      </div>
    </PageShell>
  );
}
