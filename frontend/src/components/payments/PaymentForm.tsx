'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface PaymentFormProps {
  amount: number;
  currency: string;
  courseId?: number;
  learningPathId?: number;
  onSuccess: (paymentReference: string) => void;
  onError: (error: string) => void;
  onClose: () => void;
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
  const [step, setStep] = useState<'method' | 'card' | 'paystack' | 'processing'>('method');
  const [selectedMethod, setSelectedMethod] = useState<'card' | 'paystack' | 'mobile_money'>('card');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Card form state
  const [cardData, setCardData] = useState({
    name: '',
    number: '',
    expiry: '',
    cvc: '',
  });

  // Paystack/Mobile Money form state
  const [paystackData, setPaystackData] = useState({
    email: '',
    phone: '',
    provider: 'mtn',
  });

  const formatCardNumber = (value: string) => {
    const digits = value.replace(/\D/g, '');
    const groups = digits.match(/.{1,4}/g) || [];
    return groups.join(' ');
  };

  const formatExpiry = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length >= 2) {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
    }
    return digits;
  };

  const validateCard = () => {
    if (!cardData.name.trim()) return 'Cardholder name is required';
    if (cardData.number.replace(/\s/g, '').length < 15) return 'Invalid card number';
    if (!/^\d{2}\/\d{2}$/.test(cardData.expiry)) return 'Invalid expiry date (MM/YY)';
    if (cardData.cvc.length < 3) return 'Invalid CVC';
    return null;
  };

  const handleCardSubmit = async () => {
    const validationError = validateCard();
    if (validationError) {
      setError(validationError);
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // In production, this would integrate with Stripe.js
      // For now, simulate payment processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      const paymentReference = `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      onSuccess(paymentReference);
    } catch (err) {
      setError('Payment failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handlePaystackSubmit = async () => {
    if (!paystackData.email || !paystackData.phone) {
      setError('Email and phone number are required');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // In production, this would integrate with Paystack inline.js
      await new Promise(resolve => setTimeout(resolve, 2000));

      const paymentReference = `PAY_PS_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      onSuccess(paymentReference);
    } catch (err) {
      setError('Payment failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleMobileMoneySubmit = async () => {
    if (!paystackData.phone || !paystackData.provider) {
      setError('Phone number and provider are required');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // In production, this would integrate with Paystack Mobile Money
      await new Promise(resolve => setTimeout(resolve, 2000));

      const paymentReference = `PAY_MM_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      onSuccess(paymentReference);
    } catch (err) {
      setError('Payment failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Payment</CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        </CardHeader>

        <CardContent>
          {/* Amount Display */}
          <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Amount to Pay</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)}
            </p>
            {courseId && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Course enrollment</p>}
            {learningPathId && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Learning path enrollment</p>}
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Step 1: Payment Method Selection */}
          {step === 'method' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">Choose your payment method</p>

              <Button
                variant="outline"
                className="w-full justify-start gap-4"
                onClick={() => { setSelectedMethod('card'); setStep('card'); }}
              >
                <div className="flex items-center gap-3 w-full">
                  <div className="h-10 w-10 rounded-lg bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">Credit / Debit Card</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Visa, Mastercard, Amex</p>
                  </div>
                </div>
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start gap-4"
                onClick={() => { setSelectedMethod('paystack'); setStep('paystack'); }}
              >
                <div className="flex items-center gap-3 w-full">
                  <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600 dark:bg-green-900/30 dark:text-green-400">
                    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2V4.1c0-.89.71-1.61 1.6-1.61 1.18 0 2.14.98 2.14 2.18 0 1.32-.81 2.34-1.82 2.5v.9c0 .55.45 1 1 1h1v3.9c0 .55.45 1 1 1h1c1.1 0 2 .9 2 2v4.93z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">Paystack</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Bank transfer, Card, USSD</p>
                  </div>
                </div>
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start gap-4"
                onClick={() => { setSelectedMethod('mobile_money'); setStep('paystack'); }}
              >
                <div className="flex items-center gap-3 w-full">
                  <div className="h-10 w-10 rounded-lg bg-yellow-100 flex items-center justify-center text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">Mobile Money</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">MTN, Vodafone, AirtelTigo</p>
                  </div>
                </div>
              </Button>
            </div>
          )}

          {/* Step 2: Card Payment */}
          {step === 'card' && (
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setStep('method')} className="w-full justify-start">
                ← Back
              </Button>

              <Input
                label="Cardholder Name"
                placeholder="John Doe"
                value={cardData.name}
                onChange={(e) => setCardData({ ...cardData, name: e.target.value })}
              />

              <Input
                label="Card Number"
                placeholder="1234 5678 9012 3456"
                value={cardData.number}
                onChange={(e) => setCardData({ ...cardData, number: formatCardNumber(e.target.value) })}
                maxLength={19}
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Expiry (MM/YY)"
                  placeholder="MM/YY"
                  value={cardData.expiry}
                  onChange={(e) => setCardData({ ...cardData, expiry: formatExpiry(e.target.value) })}
                  maxLength={5}
                />
                <Input
                  label="CVC"
                  placeholder="123"
                  value={cardData.cvc}
                  onChange={(e) => setCardData({ ...cardData, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  type="password"
                  maxLength={4}
                />
              </div>

              <Button
                className="w-full"
                onClick={handleCardSubmit}
                disabled={processing}
              >
                {processing ? 'Processing...' : `Pay ${new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)}`}
              </Button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                Secured by Stripe. We don't store your card details.
              </p>
            </div>
          )}

          {/* Step 3: Paystack / Mobile Money */}
          {step === 'paystack' && (
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setStep('method')} className="w-full justify-start">
                ← Back
              </Button>

              <p className="text-sm text-slate-600 dark:text-slate-400">
                {selectedMethod === 'paystack' ? 'Pay with Paystack (Card, Bank Transfer, USSD)' : 'Pay with Mobile Money'}
              </p>

              <Input
                label="Email Address"
                placeholder="you@example.com"
                type="email"
                value={paystackData.email}
                onChange={(e) => setPaystackData({ ...paystackData, email: e.target.value })}
              />

              <Input
                label="Phone Number"
                placeholder="+233 XX XXX XXXX"
                value={paystackData.phone}
                onChange={(e) => setPaystackData({ ...paystackData, phone: e.target.value })}
              />

              {selectedMethod === 'mobile_money' && (
                <Select
                  label="Provider"
                  value={paystackData.provider}
                  onChange={(e) => setPaystackData({ ...paystackData, provider: e.target.value })}
                  options={[
                    { value: 'mtn', label: 'MTN Mobile Money' },
                    { value: 'vodafone', label: 'Vodafone Cash' },
                    { value: 'airteltigo', label: 'AirtelTigo Money' },
                  ]}
                  placeholder="Select provider"
                />
              )}

              <Button
                className="w-full"
                onClick={selectedMethod === 'paystack' ? handlePaystackSubmit : handleMobileMoneySubmit}
                disabled={processing}
              >
                {processing ? 'Processing...' : `Pay ${new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)}`}
              </Button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                Powered by Paystack. Secure and encrypted.
              </p>
            </div>
          )}

          {/* Processing Step */}
          {step === 'processing' && (
            <div className="text-center py-8">
              <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4" />
              <p className="text-slate-900 dark:text-slate-100">Processing your payment...</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Please do not close this window</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}