'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

/** A bottom bar on phones that invites visitors who are not signed in to create a free account. */
export function StickyMobileCta() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(!localStorage.getItem('auth_token')); } catch { setShow(true); }
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur md:hidden dark:border-slate-700 dark:bg-slate-900/95">
      <Link href="/register" className="btn-primary flex w-full justify-center">Start learning free</Link>
    </div>
  );
}
