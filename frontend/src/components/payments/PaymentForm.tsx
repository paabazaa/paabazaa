'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

interface PaymentFormProps {
  amount: number;
  currency: string;
  courseId?: number;
  learningPathId?: number;
  onSuccess: (paymentReference: string) => void;
  onError: (error: string) => void;
  onClose: () => void;
}

interface CheckoutData {
  payment: { payment_reference: string; status: string };
  payment_intent?: string | null;
  publishable_key?: string | null;
  redirect_url?: string | null;
}

interface StripeElementsInstance {
  create(type: 'payment'): { mount(selector: string): void; unmount(): void };
}

interface StripeInstance {
  elements(options: { clientSecret: string }): StripeElementsInstance;
  confirmPayment(options: {
    elements: StripeElementsInstance;
    confirmParams: { return_url: string };
    redirect: 'if_required';
  }): Promise<{ error?: { message?: string }; paymentIntent?: { status: string } }>;
}

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeInstance;
  }
}

let stripeScriptPromise: Promise<void> | null = null;

function loadStripeJs(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Payments are only available in a browser.'));
  if (window.Stripe) return Promise.resolve();
  if (!stripeScriptPromise) {
    stripeScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-stripe-js]');
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Unable to load the secure payment form.')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://js.stripe.com/v3/';
      script.async = true;
      script.dataset.stripeJs = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Unable to load the secure payment form.'));
      document.head.appendChild(script);
    });
  }
  return stripeScriptPromise;
}

export function PaymentForm({
  amount,
  currency,
  courseId,
  learningPathId,
  onSuccess,
  onError,
  onClose,
}: PaymentFormProps) {
  const [method, setMethod] = useState<'stripe' | 'paystack'>('stripe');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentReference, setPaymentReference] = useState<string | null>(null);
  const [stripeElements, setStripeElements] = useState<StripeElementsInstance | null>(null);
  const [stripe, setStripe] = useState<StripeInstance | null>(null);
  const [paymentElementMounted, setPaymentElementMounted] = useState(false);

  const formattedAmount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);

  const initializeCheckout = async () => {
    if (!courseId && !learningPathId) {
      throw new Error('A course or learning path must be selected.');
    }

    const response = await api.post<CheckoutData>('/payments/checkout', {
      course_id: courseId,
      learning_path_id: learningPathId,
      payment_method: method,
    });

    if (!response.success || !response.data?.payment?.payment_reference) {
      throw new Error(response.message || 'The payment provider could not initialize checkout.');
    }

    return response.data;
  };

  const handleStripeInitialize = async () => {
    setProcessing(true);
    setError(null);

    try {
      const checkout = await initializeCheckout();
      if (!checkout.payment_intent || !checkout.publishable_key) {
        throw new Error('Stripe did not return the required secure payment details.');
      }

      await loadStripeJs();
      if (!window.Stripe) throw new Error('Stripe.js did not initialize.');

      const stripeClient = window.Stripe(checkout.publishable_key);
      const elements = stripeClient.elements({ clientSecret: checkout.payment_intent });
      const element = elements.create('payment');

      setPaymentReference(checkout.payment.payment_reference);
      setStripe(stripeClient);
      setStripeElements(elements);

      window.setTimeout(() => {
        element.mount('#stripe-payment-element');
        setPaymentElementMounted(true);
      }, 0);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to initialize card payment.';
      setError(message);
      onError(message);
    } finally {
      setProcessing(false);
    }
  };

  const handleStripeConfirm = async () => {
    if (!stripe || !stripeElements || !paymentReference) return;

    setProcessing(true);
    setError(null);
    try {
      const returnUrl = new URL('/payment/callback', window.location.origin);
      returnUrl.searchParams.set('reference', paymentReference);
      const result = await stripe.confirmPayment({
        elements: stripeElements,
        confirmParams: { return_url: returnUrl.toString() },
        redirect: 'if_required',
      });

      if (result.error) {
        throw new Error(result.error.message || 'The card payment could not be confirmed.');
      }

      if (result.paymentIntent?.status === 'succeeded') {
        // The browser result is not authoritative; only the server's webhook-verified status may trigger success.
        try {
          const verification = await api.get<{ status: string }>(
            `/payments/by-reference/${encodeURIComponent(paymentReference)}`,
          );
          if (verification.data?.status === 'completed') {
            onSuccess(paymentReference);
          }
        } catch {
          // The callback page continues polling the server until the webhook is processed.
        }
      }
      window.location.assign(returnUrl.toString());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment confirmation failed.';
      setError(message);
      onError(message);
    } finally {
      setProcessing(false);
    }
  };

  const handlePaystack = async () => {
    setProcessing(true);
    setError(null);
    try {
      const checkout = await initializeCheckout();
      if (!checkout.redirect_url) {
        throw new Error('Paystack did not return a secure checkout URL.');
      }
      window.location.assign(checkout.redirect_url);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to initialize Paystack checkout.';
      setError(message);
      onError(message);
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="max-h-[90vh] w-full max-w-md overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Secure payment</CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={processing}>Close</Button>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
            <p className="mb-1 text-sm text-slate-500 dark:text-slate-400">Amount displayed for reference</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{formattedAmount}</p>
            {courseId && <p className="mt-1 text-sm text-slate-500">Course enrollment</p>}
            {learningPathId && <p className="mt-1 text-sm text-slate-500">Learning path enrollment</p>}
            <p className="mt-2 text-xs text-slate-500">The server calculates and verifies the final payable amount.</p>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
              {error}
            </div>
          )}

          {!paymentReference && (
            <>
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">Choose a payment provider</legend>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
                  <input type="radio" name="payment-provider" checked={method === 'stripe'} onChange={() => setMethod('stripe')} />
                  <span>
                    <span className="block font-medium">Credit or debit card</span>
                    <span className="block text-sm text-slate-500">Secure card entry powered by Stripe</span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
                  <input type="radio" name="payment-provider" checked={method === 'paystack'} onChange={() => setMethod('paystack')} />
                  <span>
                    <span className="block font-medium">Paystack</span>
                    <span className="block text-sm text-slate-500">Available payment methods shown by Paystack</span>
                  </span>
                </label>
              </fieldset>

              <Button className="w-full" onClick={method === 'stripe' ? handleStripeInitialize : handlePaystack} disabled={processing}>
                {processing ? 'Connecting securely…' : method === 'stripe' ? 'Continue to secure card form' : 'Continue to Paystack'}
              </Button>
            </>
          )}

          {paymentReference && (
            <div className="space-y-4">
              <div id="stripe-payment-element" className="min-h-16 rounded-lg border p-3" />
              <Button className="w-full" onClick={handleStripeConfirm} disabled={processing || !paymentElementMounted}>
                {processing ? 'Confirming…' : 'Pay securely'}
              </Button>
              <p className="text-center text-xs text-slate-500">
                Card details are collected by Stripe Elements and are not sent to this application.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
