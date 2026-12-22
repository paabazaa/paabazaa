export function Prose({ updated, children }: { updated?: string; children: React.ReactNode }) {
  return (
    <article className="max-w-3xl space-y-4 leading-7 text-slate-700 dark:text-slate-300 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 dark:[&_h2]:text-slate-50 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_a]:text-primary-600 [&_a]:underline">
      {updated && <p className="text-sm text-slate-500">Last updated: {updated}</p>}
      {children}
    </article>
  );
}
