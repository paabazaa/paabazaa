'use client';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export function PageShell({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" className="container mx-auto flex-1 px-4 pt-28 pb-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">{title}</h1>
        {intro && <p className="mt-2 text-slate-600 dark:text-slate-400">{intro}</p>}
        <div className="mt-8">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
