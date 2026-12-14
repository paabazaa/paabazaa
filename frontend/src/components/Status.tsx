export function Status({ loading, error, empty }: { loading?: boolean; error?: string | null; empty?: string }) {
  if (loading) return <p role="status" className="text-slate-500">Loading…</p>;
  if (error) return <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>;
  return <p className="text-slate-500">{empty}</p>;
}
