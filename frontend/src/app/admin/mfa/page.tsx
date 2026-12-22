'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

type SetupData = { secret: string; otpauth_uri: string };
type ConfirmData = { recovery_codes: string[] };

export default function AdminMfaPage() {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupData | null>(null);
  const [otp, setOtp] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = api.getToken();
    if (!token) {
      router.replace('/login');
      return;
    }

    fetch(`${API_BASE_URL}/admin/mfa/setup`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to start administrator MFA setup.');
        setSetup(result.data);
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Unable to start MFA setup.'))
      .finally(() => setLoading(false));
  }, [router]);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE_URL}/admin/mfa/confirm`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${api.getToken() || ''}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ otp }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'The authenticator code was not accepted.');
      const codes = (result.data as ConfirmData | undefined)?.recovery_codes;
      if (!codes?.length) throw new Error('MFA was enabled, but recovery codes were not returned. Contact an administrator before leaving this page.');
      setRecoveryCodes(codes);
      setOtp('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm MFA.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Link href="/" className="text-sm font-semibold text-primary-600">LearnHub</Link>
        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">Secure your administrator account</h1>

        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

        {loading && <p className="mt-6 text-sm text-slate-600 dark:text-slate-400">Preparing your authenticator setup…</p>}

        {!loading && !recoveryCodes && setup && (
          <>
            <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-300">
              <li>Open an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password.</li>
              <li>Add an account using the setup key below. Keep this key private.</li>
              <li>Enter the current six-digit code to confirm enrollment.</li>
            </ol>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Manual setup key</p>
              <code className="mt-2 block break-all text-lg font-bold tracking-widest text-slate-900 dark:text-white">{setup.secret}</code>
              <p className="mt-3 text-xs text-slate-500">Authenticator URI</p>
              <code className="mt-1 block break-all text-xs text-slate-600 dark:text-slate-400">{setup.otpauth_uri}</code>
            </div>

            <form onSubmit={confirm} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Six-digit authenticator code
                <input required minLength={6} maxLength={6} pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-center text-xl tracking-[0.5em] text-slate-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              </label>
              <button disabled={busy} type="submit" className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
                {busy ? 'Verifying…' : 'Confirm administrator MFA'}
              </button>
            </form>
          </>
        )}

        {recoveryCodes && (
          <div className="mt-6">
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
              Save these recovery codes now. Each code works once, they are stored only as hashes, and this page will not show them again after you leave.
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              {recoveryCodes.map(code => <code key={code} className="rounded bg-slate-100 px-3 py-2 text-center font-semibold tracking-wider text-slate-900 dark:bg-slate-800 dark:text-white">{code}</code>)}
            </div>
            <button onClick={() => navigator.clipboard?.writeText(recoveryCodes.join('\n'))} type="button" className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              Copy recovery codes
            </button>
            <button onClick={() => router.replace('/admin')} type="button" className="mt-3 w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700">
              I have saved my recovery codes — continue
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
