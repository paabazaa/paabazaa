'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export function ContactForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your name.';
    if (!emailOk(form.email)) e.email = 'Enter a valid email address, like name@example.com.';
    if (form.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFormError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await api.post('/contact', form);
      router.push('/thank-you?from=contact');
    } catch (err) {
      setFormError((err as Error).message || 'We could not send your message. Please try again.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4" aria-label="Contact form">
      <Input label="Your name" autoComplete="name" required value={form.name} onChange={set('name')} error={errors.name} />
      <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={errors.email} />
      <Input label="Subject (optional)" value={form.subject} onChange={set('subject')} />
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Message</label>
        <textarea id="message" rows={6} required value={form.message} onChange={set('message')} aria-invalid={errors.message ? 'true' : 'false'} aria-describedby={errors.message ? 'message-error' : undefined}
          className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${errors.message ? 'border-red-500' : 'border-neutral-300'}`} />
        {errors.message && <p id="message-error" role="alert" className="mt-1.5 text-sm text-red-600">{errors.message}</p>}
      </div>
      {/* Honeypot: real people never see or fill this. */}
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label></div>
      {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
      <Button type="submit" isLoading={busy}>Send message</Button>
    </form>
  );
}
