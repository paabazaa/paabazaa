/**
 * Cookie-consent logic (kept free of React so it can be tested in a plain browser page).
 * Analytics may run ONLY when the stored choice is exactly 'accepted'. No choice means no analytics.
 */
export const CONSENT_KEY = 'cookie_consent';
export type Consent = 'accepted' | 'declined' | null;

export function readConsent(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Consent {
  try {
    const v = storage?.getItem(CONSENT_KEY);
    return v === 'accepted' || v === 'declined' ? v : null;
  } catch {
    return null;
  }
}

export function analyticsAllowed(consent: Consent, gaId: string): boolean {
  return consent === 'accepted' && gaId.length > 0;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Removes Google Analytics cookies (_ga, _ga_<id>, _gid, _gat*) for this host and its parent domains. */
export function clearAnalyticsCookies(doc: Pick<Document, 'cookie'> = document, hostname: string = location.hostname): void {
  const names = doc.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^(_ga|_gid|_gat)/.test(n));
  const parts = hostname.split('.');
  const domains = ['', hostname];
  for (let i = 1; i < parts.length - 1; i++) domains.push('.' + parts.slice(i).join('.'));
  for (const name of names) {
    for (const d of domains) {
      doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    }
  }
}

/** Withdraw consent: remember the refusal, switch the Google tag off for this page, delete its cookies. */
export function withdrawAnalytics(gaId: string): void {
  try { localStorage.setItem(CONSENT_KEY, 'declined'); } catch { /* storage blocked: nothing was stored anyway */ }
  if (gaId) (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] = true;
  clearAnalyticsCookies();
}

export function giveConsent(): void {
  try { localStorage.setItem(CONSENT_KEY, 'accepted'); } catch { /* ignore */ }
}
