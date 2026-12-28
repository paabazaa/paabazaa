'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { site } from '@/lib/site';

import { CONSENT_KEY, Consent, analyticsAllowed, readConsent, withdrawAnalytics, giveConsent, clearAnalyticsCookies } from '@/lib/consent';

/** Buttons on the Cookie Policy page: see the current choice, change it, or withdraw consent at any time. */
export function CookieReset() {
  const [choice, setChoice] = useState<Consent>(null);
  useEffect(() => setChoice(readConsent()), []);
  const change = (c: 'accepted' | 'declined') => {
    if (c === 'declined') withdrawAnalytics(site.gaId);
    else giveConsent();
    window.location.reload(); // analytics scripts are added or dropped on a clean page load
  };
  return (
    <div className="space-y-3">
      <p role="status">
        Your choice for analytics cookies: <strong>{choice === 'accepted' ? 'Allowed' : choice === 'declined' ? 'Not allowed' : 'Not chosen yet (analytics is off)'}</strong>
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-outline" onClick={() => change('declined')}>Withdraw consent / decline analytics</button>
        <button type="button" className="btn-outline" onClick={() => change('accepted')}>Allow analytics</button>
        <button type="button" className="btn-outline" onClick={() => { try { localStorage.removeItem(CONSENT_KEY); } catch {} clearAnalyticsCookies(); window.location.reload(); }}>
          Clear my choice
        </button>
      </div>
    </div>
  );
}

/** Cookie banner. Analytics (if configured) loads only after the visitor accepts. */
export function CookieConsent() {
  const [choice, setChoice] = useState<Consent>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(readConsent());
    setReady(true);
  }, []);

  const decide = (c: 'accepted' | 'declined') => {
    if (c === 'accepted') giveConsent(); else withdrawAnalytics(site.gaId);
    setChoice(c);
  };

  return (
    <>
      {ready && analyticsAllowed(choice, site.gaId) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${site.gaId}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${site.gaId}');`}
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
