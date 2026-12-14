import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/Card';

export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

export function CardLink({ href, title, text }: { href: string; title: string; text?: string | null }) {
  return (
    <Link href={href} className="block">
      <Card variant="hover" className="h-full">
        <CardContent>
          <h2 className="font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
          {text && <p className="mt-1 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">{text}</p>}
        </CardContent>
      </Card>
    </Link>
  );
}
