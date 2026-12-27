'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { QrCode } from '@/components/QrCode';
import { api } from '@/lib/api';
import { User } from '@/types';

type Step = 'password' | 'code' | 'setup' | 'recovery';
type Session = { user: User; token: string };

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(
    params.get('verified') === '1' ? 'Your email is verified. You can sign in now.' :
    params.get('verified') === '0' ? 'That verification link is invalid or has expired. Sign in to request a new one.' : '',
  );
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<Step>('password');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const finish = (s: Session) => {
    api.setToken(s.token);
    const role = s.user.role?.name;
    router.push(role === 'admin' ? '/admin' : role === 'instructor' ? '/instructor' : '/dashboard');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) fe.email = 'Enter a valid email address, like name@example.com.';
    if (!form.password) fe.password = 'Enter your password.';
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0) return;
    setBusy(true);
    setError('');
    setNotice('');
    setNeedsVerification(false);
    try {
      const res = await api.post<any>('/auth/login', form);
      const d = res.data;
      if (d.mfa_required) {
        api.setToken(d.mfa_token);
        setStep('code');
      } else if (d.mfa_setup_required) {
        api.setToken(d.mfa_token);
        const s = await api.post<{ secret: string; otpauth_uri: string }>('/auth/mfa/setup');
        setSetup(s.data);
        setStep('setup');
      } else {
        finish(d as Session);
      }
    } catch (err) {
      setError((err as Error).message);
      if ((err as any).payload?.requires_verification) setNeedsVerification(true);
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = useRecovery ? { recovery_code: code.trim() } : { code: code.replace(/\s/g, '') };
      const res = await api.post<Session>(step === 'setup' ? '/auth/mfa/confirm' : '/auth/mfa/verify', body);
      if (step === 'setup') {
        setSession(res.data);
        setRecoveryCodes((res.data as any).recovery_codes ?? []);
        setStep('recovery');
      } else {
        finish(res.data);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError('');
    try {
      await api.post('/auth/email/resend', { email: form.email });
      setNotice('If that account needs verifying, a new link is on its way.');
      setNeedsVerification(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (step === 'recovery' && session) {
    return (
      <div className="max-w-md space-y-4">
        <h2 className="text-lg font-semibold">Save your recovery codes</h2>
        <p className="text-sm">Each code works once if you lose your authenticator app. They are shown only now. Store them somewhere safe.</p>
        <ul className="grid grid-cols-2 gap-2 font-mono text-sm" aria-label="Recovery codes">
          {recoveryCodes.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <Button className="w-full" onClick={() => finish(session)}>I have saved them, continue</Button>
      </div>
    );
  }

  if (step === 'code' || step === 'setup') {
    return (
      <form onSubmit={verifyCode} noValidate className="max-w-md space-y-4">
        {step === 'setup' && setup && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Set up two-step verification</h2>
            <p className="text-sm">Administrator accounts need an authenticator app. Scan the code, or type the key into your app, then enter the 6-digit code.</p>
            <QrCode value={setup.otpauth_uri} size={160} label="Authenticator setup QR code" />
            <p className="text-sm">Key: <code className="font-mono break-all">{setup.secret}</code></p>
          </div>
        )}
        {step === 'code' && <h2 className="text-lg font-semibold">Two-step verification</h2>}
        <Input
          label={useRecovery ? 'Recovery code' : '6-digit code'}
          inputMode={useRecovery ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button type="submit" isLoading={busy} className="w-full">{step === 'setup' ? 'Confirm and finish' : 'Verify'}</Button>
        {step === 'code' && (
          <button type="button" className="text-sm text-primary-600 hover:underline" onClick={() => { setUseRecovery(!useRecovery); setCode(''); }}>
            {useRecovery ? 'Use my authenticator app instead' : 'Use a recovery code instead'}
          </button>
        )}
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-4">
      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
      <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={fieldErrors.email} />
      <Input label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={set('password')} error={fieldErrors.password} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {needsVerification && (
        <button type="button" onClick={resend} className="text-sm text-primary-600 hover:underline">Send the verification email again</button>
      )}
      <Button type="submit" isLoading={busy} className="w-full">Sign in</Button>
      <p className="text-sm flex justify-between">
        <Link href="/register" className="text-primary-600 hover:underline">New here? Create an account</Link>
        <Link href="/forgot-password" className="text-primary-600 hover:underline">Forgot password?</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <PageShell title="Sign in">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </PageShell>
  );
}
