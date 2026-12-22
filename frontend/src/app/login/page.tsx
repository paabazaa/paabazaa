'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

type LoginResponse = {
  success?: boolean;
  message?: string;
  requires_mfa?: boolean;
  requires_verification?: boolean;
  requires_mfa_setup?: boolean;
  data?: { token?: string };
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeType, setCodeType] = useState<'otp' | 'recovery_code'>('otp');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');

    try {
      const body: Record<string, unknown> = { email, password, remember };
      if (mfaRequired) body[codeType] = code.trim();

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as LoginResponse;

      if (response.status === 403 && result.requires_mfa) {
        setMfaRequired(true);
        setNotice('Administrator MFA is required. Enter your authenticator code or a one-time recovery code.');
        return;
      }

      if (response.status === 403 && result.requires_verification) {
        setNotice('Verify your email address before signing in. Use the verification link sent to your inbox.');
        return;
      }

      if (!response.ok || !result.data?.token) {
        throw new Error(result.message || 'Unable to sign in. Check your details and try again.');
      }

      api.setToken(result.data.token);
      router.replace(result.requires_mfa_setup ? '/admin/mfa' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <Link href="/" className="text-sm font-semibold text-primary-600">LearnHub</Link>
        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">Sign in</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Access your courses and learning dashboard.
        </p>

        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">{notice}</p>}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Email address
            <input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>

          {mfaRequired && (
            <>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setCodeType('otp'); setCode(''); }} className={`flex-1 rounded-lg border px-3 py-2 text-sm ${codeType === 'otp' ? 'border-primary-600 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>Authenticator code</button>
                <button type="button" onClick={() => { setCodeType('recovery_code'); setCode(''); }} className={`flex-1 rounded-lg border px-3 py-2 text-sm ${codeType === 'recovery_code' ? 'border-primary-600 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>Recovery code</button>
              </div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {codeType === 'otp' ? 'Six-digit authenticator code' : 'One-time recovery code'}
                <input required autoComplete="one-time-code" inputMode="text" value={code} onChange={e => setCode(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 tracking-wider text-slate-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              </label>
            </>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="rounded border-slate-300" />
            Keep me signed in
          </label>

          <button disabled={busy} type="submit" className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? 'Signing in…' : mfaRequired ? 'Verify and sign in' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          New to LearnHub? <Link href="/register" className="font-semibold text-primary-600 hover:underline">Create an account</Link>
        </p>
      </section>
    </main>
  );
}
