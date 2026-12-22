'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { site } from '@/lib/site';

const KEY = 'cookie_consent';
type Choice = 'accepted' | 'declined' | null;

function read(): Choice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'accepted' || v === 'declined' ? v : null;
  } catch {
    return null;
  }
}

export function CookieReset() {
  return (
    <button type="button" className="btn-outline" onClick={() => { try { localStorage.removeItem(KEY); } catch {} window.location.reload(); }}>
      Reset my cookie choice
    </button>
  );
}

/** Cookie banner. Analytics (if configured) loads only after the visitor accepts. */
export function CookieConsent() {
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(read());
    setReady(true);
  }, []);

  const decide = (c: 'accepted' | 'declined') => {
    try { localStorage.setItem(KEY, c); } catch {}
    setChoice(c);
  };

  return (
    <>
      {ready && choice === 'accepted' && site.gaId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${site.gaId}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${site.gaId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {ready && choice === null && (
        <div role="dialog" aria-live="polite" aria-label="Cookie consent" className="fixed inset-x-0 bottom-0 z-[60] border-t border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="container mx-auto flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              We use essential storage to keep you signed in{site.gaId ? ', and analytics cookies if you allow them' : ''}. See our <Link href="/cookies" className="text-primary-600 underline">Cookie Policy</Link>.
            </p>
            <div className="flex gap-3">
              <button type="button" className="btn-outline" onClick={() => decide('declined')}>Decline</button>
              <button type="button" className="btn-primary" onClick={() => decide('accepted')}>Accept</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
