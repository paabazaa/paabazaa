'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/layout/PageShell';
import { Status } from '@/components/Status';
import { QrCode } from '@/components/QrCode';
import { useApi } from '@/lib/useApi';
import { Certificate } from '@/types';

function Content() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApi<Certificate>(`/certificates/${id}`);

  if (!data) return <Status loading={loading} error={error} />;

  // The QR code opens this site's public verification page for this certificate.
  const verifyUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/verify/${encodeURIComponent(data.certificate_number)}`;

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-3xl rounded-2xl border-4 border-double border-indigo-300 bg-white p-8 text-center shadow-sm print:shadow-none sm:p-12 dark:bg-white">
        <p className="text-sm font-semibold tracking-[0.3em] text-indigo-600">PAABAZAA</p>
        <h2 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">Certificate of Completion</h2>
        <p className="mt-6 text-slate-600">This certifies that</p>
        <p className="mt-2 text-3xl font-bold text-indigo-700">{data.student_name}</p>
        <p className="mt-4 text-slate-600">has successfully completed</p>
        <p className="mt-2 text-xl font-semibold text-slate-900">{data.course_title}</p>

        <div className="mt-10 flex flex-col items-center justify-between gap-6 sm:flex-row sm:items-end">
          <div className="text-left text-sm text-slate-600">
            <p>Issued: {new Date(data.issued_at).toLocaleDateString()}</p>
            {data.instructor_name && <p>Instructor: {data.instructor_name}</p>}
            <p className="mt-1 font-mono text-xs text-slate-500">No. {data.certificate_number}</p>
          </div>
          <div className="flex flex-col items-center">
            <QrCode value={verifyUrl} size={112} label={`QR code to verify certificate ${data.certificate_number}`} />
            <p className="mt-1 text-xs font-medium text-slate-600">Scan to verify</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-4 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Print or save as PDF
        </button>
        <Link href={`/verify/${data.certificate_number}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800">
          Verify this certificate
        </Link>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <PageShell title="Certificate">
      <Suspense>
        <Content />
      </Suspense>
    </PageShell>
  );
}
