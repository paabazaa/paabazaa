'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main-content" className="container mx-auto flex min-h-screen flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">Something went wrong</h1>
      <p className="text-slate-600 dark:text-slate-400" role="alert">
        We could not load this page. Your progress is safe. Please try again.
      </p>
      <div className="flex gap-4">
        <button type="button" onClick={reset} className="btn-primary">Try again</button>
        <Link href="/" className="btn-outline inline-flex">Home</Link>
      </div>
    </main>
  );
}
