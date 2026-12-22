'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

type PaymentStatus = {
  payment_reference: string;
  status: string;
  amount: string | number;
  currency: string;
  paid_at: string | null;
};

function PaymentCallbackContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get('reference') || searchParams.get('trxref');
  const [status, setStatus] = useState<'checking' | 'completed' | 'failed' | 'pending' | 'error'>(reference ? 'checking' : 'error');
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [message, setMessage] = useState(reference ? 'Verifying payment with the server…' : 'The payment reference is missing. Please contact support before attempting another payment.');

  useEffect(() => {
    if (!reference) return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const checkPayment = async () => {
      try {
        const response = await api.get<PaymentStatus>(`/payments/by-reference/${encodeURIComponent(reference)}`);
        if (cancelled) return;

        const current = response.data;
        setPayment(current);

        if (current.status === 'completed') {
          setStatus('completed');
          setMessage('Your payment has been verified by the payment provider.');
          return;
        }

        if (['failed', 'cancelled', 'refunded'].includes(current.status)) {
          setStatus('failed');
          setMessage('The payment was not completed. No course access has been granted by this payment.');
          return;
        }

        attempts += 1;
        if (attempts >= 20) {
          setStatus('pending');
          setMessage('The provider has not confirmed this payment yet. You can safely return later; do not pay again while this transaction is pending.');
          return;
        }

        setMessage('Waiting for authoritative confirmation from the payment provider…');
        timer = setTimeout(checkPayment, 3000);
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'Unable to verify this payment.');
      }
    };

    void checkPayment();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [reference]);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Payment confirmation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            {status === 'checking' && <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />}
            {status === 'completed' && <span aria-hidden="true" className="text-2xl text-green-600">✓</span>}
            {status === 'failed' && <span aria-hidden="true" className="text-2xl text-red-600">!</span>}
            <p role="status" aria-live="polite">{message}</p>
          </div>

          {payment && (
            <dl className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-800">
              <dt className="text-slate-500">Reference</dt>
              <dd className="break-all text-right">{payment.payment_reference}</dd>
              <dt className="text-slate-500">Amount</dt>
              <dd className="text-right">{new Intl.NumberFormat('en-US', { style: 'currency', currency: payment.currency }).format(Number(payment.amount))}</dd>
              <dt className="text-slate-500">Server status</dt>
              <dd className="text-right capitalize">{payment.status.replaceAll('_', ' ')}</dd>
            </dl>
          )}

          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard" className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white">Go to dashboard</Link>
            <Link href="/courses" className="rounded-md border px-4 py-2 text-sm font-medium">Browse courses</Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-6">Checking payment…</main>}>
      <PaymentCallbackContent />
    </Suspense>
  );
}
