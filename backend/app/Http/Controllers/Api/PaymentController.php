<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\UserSubscription;
use App\Models\Subscription;
use App\Models\Coupon;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function checkout(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'course_id' => 'nullable|exists:courses,id|required_without_all:learning_path_id,subscription_id',
            'learning_path_id' => 'nullable|exists:learning_paths,id|required_without_all:course_id,subscription_id',
            'subscription_id' => 'nullable|exists:subscriptions,id|required_without_all:course_id,learning_path_id',
            'coupon_code' => 'nullable|string|exists:coupons,code',
            'payment_method' => 'required|in:stripe,paystack,mobile_money',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $targets = array_filter([
            $request->input('course_id'),
            $request->input('learning_path_id'),
            $request->input('subscription_id'),
        ], fn ($value) => $value !== null && $value !== '');

        if (count($targets) !== 1) {
            return response()->json(['success' => false, 'message' => 'Select exactly one course, learning path, or subscription.'], 422);
        }

        $course = null;
        $learningPath = null;
        $subscription = null;
        $amount = 0;
        $currency = 'USD';
        $type = 'course_purchase';

        if ($request->course_id) {
            $course = Course::find($request->course_id);
            if (!$course) {
                return response()->json([
                    'success' => false,
                    'message' => 'Course not found',
                ], 404);
            }

            if ($course->status !== 'published') {
                return response()->json([
                    'success' => false,
                    'message' => 'Course is not available for purchase',
                ], 403);
            }

            // Check if already enrolled
            $existing = Enrollment::where('user_id', $user->id)
                ->where('course_id', $course->id)
                ->whereIn('status', ['active', 'completed'])
                ->first();

            if ($existing && $existing->hasAccess()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already enrolled in this course',
                ], 422);
            }

            $amount = $course->effective_price;
            $currency = $course->currency ?? 'USD';
            $type = 'course_purchase';
        } elseif ($request->learning_path_id) {
            $learningPath = \App\Models\LearningPath::where('status', 'published')->find($request->learning_path_id);
            if (!$learningPath) {
                return response()->json([
                    'success' => false,
                    'message' => 'Learning path not found',
                ], 404);
            }

            $existing = \App\Models\LearningPathEnrollment::where('user_id', $user->id)
                ->where('learning_path_id', $learningPath->id)
                ->whereIn('status', ['active', 'completed'])
                ->first();

            if ($existing && in_array($existing->status, ['active', 'completed'], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already enrolled in this learning path',
                ], 422);
            }

            // Calculate the price from published course records only and require one currency per bundle.
            $pathCourses = $learningPath->courses()
                ->where('courses.status', 'published')
                ->get(['courses.id', 'courses.price', 'courses.sale_price', 'courses.price_type', 'courses.currency']);

            if ($pathCourses->isEmpty()) {
                return response()->json(['success' => false, 'message' => 'Learning path has no published courses'], 422);
            }

            $currencies = $pathCourses->pluck('currency')->filter()->unique()->values();
            if ($currencies->count() > 1) {
                return response()->json(['success' => false, 'message' => 'All courses in a paid learning path must use the same currency'], 422);
            }

            $amount = (float) $pathCourses->sum(fn ($course) => $course->effective_price);
            $currency = $currencies->first() ?? 'USD';
            $type = 'bundle';
        } elseif ($request->subscription_id) {
            $subscription = Subscription::where('is_active', true)->find($request->subscription_id);
            if (!$subscription) {
                return response()->json(['success' => false, 'message' => 'Subscription plan not found or inactive'], 404);
            }

            $currentSubscription = $user->activeSubscription;
            if ($currentSubscription && $currentSubscription->hasAccess()) {
                return response()->json(['success' => false, 'message' => 'An active subscription already exists for this account.'], 422);
            }

            $amount = (float) $subscription->price;
            $currency = $subscription->currency;
            $type = 'subscription';
        }

        if ($amount <= 0) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid amount',
            ], 422);
        }

        // Preserve the authoritative server-side price before applying any discount.
        $originalAmount = $amount;

        // Apply coupon if provided
        $coupon = null;
        $discount = 0;
        if ($request->coupon_code) {
            $coupon = Coupon::where('code', strtoupper(trim($request->coupon_code)))->first();
            $appliesTo = $course ? 'course' : ($learningPath ? 'learning_path' : 'subscription');
            $appliesId = $course?->id ?? $learningPath?->id ?? $subscription?->id;

            if (!$coupon || !$coupon->isValid() || !$coupon->canUserUse($user->id)
                || !$coupon->canApplyTo($appliesTo, $appliesId)
                || $amount < (float) $coupon->minimum_amount) {
                return response()->json([
                    'success' => false,
                    'message' => 'Coupon is invalid, expired, exhausted, or not applicable to this purchase.',
                ], 422);
            }

            $discount = $coupon->calculateDiscount($amount);
            $amount = max(0, $amount - $discount);
        }

        // Reserve coupon capacity and create the pending payment atomically.
        $payment = DB::transaction(function () use (
            &$coupon, &$amount, &$discount, $originalAmount,
            $user, $course, $learningPath, $subscription, $type, $currency, $request
        ) {
            $amount = $originalAmount;
            if ($coupon) {
                $coupon = Coupon::whereKey($coupon->id)->lockForUpdate()->first();
                $appliesTo = $course ? 'course' : ($learningPath ? 'learning_path' : 'subscription');
                $appliesId = $course?->id ?? $learningPath?->id ?? $subscription?->id;

                if (!$coupon || !$coupon->isValid() || !$coupon->canUserUse($user->id)
                    || !$coupon->canApplyTo($appliesTo, $appliesId)
                    || $originalAmount < (float) $coupon->minimum_amount) {
                    return null;
                }

                $discount = $coupon->calculateDiscount($originalAmount);
                $amount = max(0, $originalAmount - $discount);
            }

            return Payment::create([
                'payment_reference' => 'PAY_' . Str::random(16),
                'user_id' => $user->id,
                'course_id' => $course?->id,
                'learning_path_id' => $learningPath?->id,
                'subscription_id' => $subscription?->id,
                'type' => $type,
                'amount' => $amount,
                'currency' => $currency,
                'gateway' => $request->payment_method,
                'status' => 'pending',
                'metadata' => [
                    'original_amount' => $originalAmount,
                    'discount' => $discount,
                    'coupon_code' => $coupon?->code,
                ],
            ]);
        });

        if (!$payment) {
            return response()->json([
                'success' => false,
                'message' => 'Coupon capacity was used by another checkout. Please validate the coupon again.',
            ], 422);
        }

        // Initialize the real provider transaction. Never return simulated checkout credentials.
        try {
            $clientData = $this->prepareGatewayPayment($payment, $request->payment_method, $user);
            if ($request->payment_method === 'stripe' && !empty($clientData['payment_intent_id'])) {
                $payment->update(['gateway_transaction_id' => $clientData['payment_intent_id']]);
            }
        } catch (\Throwable $exception) {
            $payment->update(['status' => 'failed', 'failure_reason' => 'Gateway initialization failed']);
            Log::error('Payment gateway initialization failed', [
                'payment_reference' => $payment->payment_reference,
                'gateway' => $request->payment_method,
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Payment provider is temporarily unavailable. Please try again later.',
            ], 502);
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment initialized',
            'data' => [
                'payment' => $payment,
                'client_token' => $clientData['client_token'] ?? null,
                'payment_intent' => $clientData['payment_intent'] ?? null,
                'paystack_key' => $clientData['paystack_key'] ?? null,
                'publishable_key' => $clientData['publishable_key'] ?? null,
                'redirect_url' => $clientData['redirect_url'] ?? null,
            ],
        ]);
    }

    private function prepareGatewayPayment(Payment $payment, string $gateway, User $user): array
    {
        if ($gateway === 'stripe') {
            $secret = config('services.stripe.secret');
            if (!$secret) throw new \RuntimeException('Stripe is not configured.');

            $intent = Http::withToken($secret)->asForm()->timeout(20)->post('https://api.stripe.com/v1/payment_intents', [
                'amount' => $this->toMinorUnits((float) $payment->amount, $payment->currency),
                'currency' => strtolower($payment->currency),
                'automatic_payment_methods[enabled]' => 'true',
                'metadata[payment_reference]' => $payment->payment_reference,
                'receipt_email' => $user->email,
            ])->throw()->json();

            if (empty($intent['id']) || empty($intent['client_secret'])) {
                throw new \RuntimeException('Stripe did not return a valid PaymentIntent.');
            }

            return [
                'payment_intent' => $intent['client_secret'],
                'payment_intent_id' => $intent['id'],
                'publishable_key' => config('services.stripe.key'),
            ];
        }

        if (in_array($gateway, ['paystack', 'mobile_money'], true)) {
            $secret = config('services.paystack.secret');
            if (!$secret) throw new \RuntimeException('Paystack is not configured.');

            $response = Http::withToken($secret)->acceptJson()->timeout(20)
                ->post('https://api.paystack.co/transaction/initialize', [
                    'email' => $user->email,
                    'amount' => $this->toMinorUnits((float) $payment->amount, $payment->currency),
                    'currency' => strtoupper($payment->currency),
                    'reference' => $payment->payment_reference,
                    'callback_url' => config('app.frontend_url', env('FRONTEND_URL', config('app.url'))) . '/payment/callback',
                    'metadata' => ['payment_reference' => $payment->payment_reference, 'user_id' => $user->id],
                ])->throw()->json();

            if (empty($response['status']) || empty($response['data']['authorization_url'])) {
                throw new \RuntimeException('Paystack did not return a valid checkout URL.');
            }

            return [
                'redirect_url' => $response['data']['authorization_url'],
                'paystack_key' => config('services.paystack.public_key'),
            ];
        }

        throw new \RuntimeException('Unsupported payment gateway.');
    }

    private function toMinorUnits(float $amount, string $currency): int
    {
        $zeroDecimal = ['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];
        return (int) round($amount * (in_array(strtoupper($currency), $zeroDecimal, true) ? 1 : 100));
    }

    private function validStripeSignature(string $payload, ?string $header, ?string $secret): bool
    {
        if (!$header || !$secret) return false;
        $timestamp = null;
        $signatures = [];

        foreach (explode(',', $header) as $part) {
            [$key, $value] = array_pad(explode('=', trim($part), 2), 2, null);
            if ($key === 't') $timestamp = $value;
            if ($key === 'v1' && $value) $signatures[] = $value;
        }

        if (!$timestamp || !ctype_digit((string) $timestamp) || abs(now()->timestamp - (int) $timestamp) > 300) return false;

        $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
        foreach ($signatures as $signature) {
            if (hash_equals($expected, $signature)) return true;
        }
        return false;
    }

    public function stripeWebhook(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        if (!$this->validStripeSignature($payload, $request->header('Stripe-Signature'), config('services.stripe.webhook_secret'))) {
            return response()->json(['success' => false, 'message' => 'Invalid webhook signature'], 401);
        }

        $event = json_decode($payload, true);
        if (!is_array($event) || empty($event['type']) || empty($event['data']['object'])) {
            return response()->json(['success' => false], 400);
        }

        if ($event['type'] === 'payment_intent.succeeded') {
            $this->handleStripePaymentSuccess($event['data']['object']);
        } elseif ($event['type'] === 'payment_intent.payment_failed') {
            $this->handleStripePaymentFailed($event['data']['object']);
        } elseif ($event['type'] === 'refund.updated') {
            $this->handleStripeRefundUpdated($event['data']['object']);
        }

        return response()->json(['success' => true]);
    }

    private function handleStripeRefundUpdated(array $refund): void
    {
        if (($refund['status'] ?? null) !== 'succeeded' || empty($refund['payment_intent']) || empty($refund['id'])) {
            return;
        }

        $payment = Payment::where('gateway', 'stripe')
            ->where('gateway_transaction_id', $refund['payment_intent'])
            ->first();

        if (!$payment || strtoupper((string) ($refund['currency'] ?? '')) !== strtoupper($payment->currency)) {
            return;
        }

        $this->applyConfirmedRefund(
            $payment,
            (int) ($refund['amount'] ?? 0),
            (string) $refund['currency'],
            (string) $refund['id']
        );
    }

    private function handlePaystackRefundProcessed(array $data): void
    {
        $refundId = $data['id'] ?? null;
        if (!$refundId) return;

        $secret = config('services.paystack.secret');
        if (!$secret) return;

        try {
            $verified = Http::withToken($secret)->acceptJson()->timeout(15)
                ->get('https://api.paystack.co/refund/' . rawurlencode((string) $refundId))
                ->throw()->json();
        } catch (\Throwable $exception) {
            Log::warning('Paystack refund verification request failed', ['refund_id' => $refundId]);
            return;
        }

        $refund = $verified['data'] ?? [];
        $reference = $refund['transaction']['reference']
            ?? $refund['transaction_reference']
            ?? $data['transaction_reference']
            ?? null;

        if (empty($verified['status']) || !in_array($refund['status'] ?? '', ['processed', 'success'], true) || !$reference) {
            return;
        }

        $payment = Payment::where('payment_reference', $reference)
            ->whereIn('gateway', ['paystack', 'mobile_money'])
            ->first();

        if (!$payment || strtoupper((string) ($refund['currency'] ?? '')) !== strtoupper($payment->currency)) {
            return;
        }

        $this->applyConfirmedRefund(
            $payment,
            (int) ($refund['amount'] ?? 0),
            (string) $refund['currency'],
            (string) $refundId
        );
    }

    private function applyConfirmedRefund(Payment $payment, int $minorAmount, string $currency, string $refundId): void
    {
        if ($minorAmount <= 0) return;

        DB::transaction(function () use ($payment, $minorAmount, $currency, $refundId) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
            if (!$locked || !in_array($locked->status, ['completed', 'refunded'], true)
                || strtoupper($currency) !== strtoupper($locked->currency)) return;

            $metadata = $locked->metadata ?? [];
            $requests = $metadata['refund_requests'] ?? [];
            $matched = false;

            foreach ($requests as &$request) {
                if ((string) ($request['provider_refund_id'] ?? '') === $refundId) {
                    if (($request['status'] ?? null) === 'succeeded') return;
                    if ($this->toMinorUnits((float) ($request['amount'] ?? 0), $currency) !== $minorAmount) return;
                    $request['status'] = 'succeeded';
                    $request['confirmed_at'] = now()->toISOString();
                    $matched = true;
                    break;
                }
            }
            unset($request);

            if (!$matched) return;

            $metadata['refund_requests'] = $requests;
            $confirmedRefundMinor = collect($requests)
                ->where('status', 'succeeded')
                ->sum(fn ($item) => $this->toMinorUnits((float) ($item['amount'] ?? 0), $locked->currency));
            $metadata['refund_amount_confirmed_minor'] = $confirmedRefundMinor;

            $fullRefund = $confirmedRefundMinor >= $this->toMinorUnits((float) $locked->amount, $locked->currency);
            $locked->update([
                'status' => $fullRefund ? 'refunded' : 'completed',
                'refunded_at' => $fullRefund ? now() : null,
                'metadata' => $metadata,
            ]);

            if ($fullRefund && $locked->course_id) {
                Enrollment::where('user_id', $locked->user_id)
                    ->where('course_id', $locked->course_id)
                    ->whereIn('status', ['active', 'completed'])
                    ->update(['status' => 'refunded']);
            }

            if ($fullRefund && $locked->learning_path_id) {
                \App\Models\LearningPathEnrollment::where('user_id', $locked->user_id)
                    ->where('learning_path_id', $locked->learning_path_id)
                    ->where('status', 'active')
                    ->update(['status' => 'dropped']);

                Enrollment::whereIn('id', $metadata['bundle_enrollment_ids'] ?? [])
                    ->where('user_id', $locked->user_id)
                    ->whereIn('status', ['active', 'completed'])
                    ->update(['status' => 'refunded']);
            }

            if ($fullRefund && $locked->subscription_id) {
                UserSubscription::where('user_id', $locked->user_id)
                    ->where('subscription_id', $locked->subscription_id)
                    ->whereIn('status', ['active', 'trialing'])
                    ->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            }
        });
    }

    private function handleStripePaymentSuccess(array $paymentIntent): void
    {
        $reference = $paymentIntent['metadata']['payment_reference'] ?? null;
        if (!$reference || ($paymentIntent['status'] ?? null) !== 'succeeded') return;

        DB::transaction(function () use ($reference, $paymentIntent) {
            $payment = Payment::where('payment_reference', $reference)->lockForUpdate()->first();
            if (!$payment || $payment->gateway !== 'stripe' || $payment->status !== 'pending'
                || !$payment->gateway_transaction_id
                || !hash_equals((string) $payment->gateway_transaction_id, (string) ($paymentIntent['id'] ?? ''))) return;

            $expected = $this->toMinorUnits((float) $payment->amount, $payment->currency);
            $received = (int) ($paymentIntent['amount_received'] ?? -1);
            $currency = strtoupper((string) ($paymentIntent['currency'] ?? ''));

            if ($received !== $expected || $currency !== strtoupper($payment->currency)) {
                Log::warning('Stripe payment amount/currency mismatch', ['payment_reference' => $reference]);
                return;
            }

            $payment->update([
                'status' => 'completed',
                'gateway_transaction_id' => $paymentIntent['id'] ?? null,
                'paid_at' => now(),
                'gateway_response' => [
                    'id' => $paymentIntent['id'] ?? null,
                    'status' => 'succeeded',
                    'amount_received' => $received,
                    'currency' => $currency,
                ],
            ]);

            $this->fulfillPurchase($payment);
        });
    }

    private function handleStripePaymentFailed(array $paymentIntent): void
    {
        $reference = $paymentIntent['metadata']['payment_reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)
            ->where('gateway', 'stripe')
            ->where('status', 'pending')
            ->first();
        if (!$payment || !$payment->gateway_transaction_id
            || !hash_equals((string) $payment->gateway_transaction_id, (string) ($paymentIntent['id'] ?? ''))) return;

        $payment->update([
            'status' => 'failed',
            'failure_reason' => $paymentIntent['last_payment_error']['message'] ?? 'Payment failed',
            'gateway_response' => $paymentIntent,
        ]);
    }

    public function paystackWebhook(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $signature = $request->header('x-paystack-signature');
        $secret = config('services.paystack.secret');

        if (!$secret || !$signature || !hash_equals(hash_hmac('sha512', $payload, $secret), $signature)) {
            return response()->json(['success' => false, 'message' => 'Invalid webhook signature'], 401);
        }

        $event = json_decode($payload, true);
        if (!is_array($event) || empty($event['event']) || empty($event['data']['reference'])) {
            return response()->json(['success' => false], 400);
        }

        if ($event['event'] === 'charge.success') {
            $this->handlePaystackChargeSuccess($event['data']);
        } elseif ($event['event'] === 'charge.failed') {
            $this->handlePaystackChargeFailed($event['data']);
        } elseif ($event['event'] === 'refund.processed') {
            $this->handlePaystackRefundProcessed($event['data']);
        }

        return response()->json(['success' => true]);
    }

    private function handlePaystackChargeSuccess(array $data): void
    {
        $reference = $data['reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)->first();
        if (!$payment || !in_array($payment->gateway, ['paystack', 'mobile_money'], true) || $payment->status !== 'pending') return;

        $secret = config('services.paystack.secret');
        if (!$secret) return;

        try {
            $verified = Http::withToken($secret)->acceptJson()->timeout(15)
                ->get('https://api.paystack.co/transaction/verify/' . rawurlencode($reference))
                ->throw()->json('data');
        } catch (\Throwable $exception) {
            Log::warning('Paystack verification request failed', ['payment_reference' => $reference]);
            return;
        }

        $expected = $this->toMinorUnits((float) $payment->amount, $payment->currency);
        if (($verified['status'] ?? null) !== 'success'
            || (int) ($verified['amount'] ?? -1) !== $expected
            || strtoupper((string) ($verified['currency'] ?? '')) !== strtoupper($payment->currency)
            || (string) ($verified['reference'] ?? '') !== $reference) {
            Log::warning('Paystack amount/currency/reference mismatch', ['payment_reference' => $reference]);
            return;
        }

        DB::transaction(function () use ($payment, $verified) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
            if (!$locked || $locked->status !== 'pending') return;

            $locked->update([
                'status' => 'completed',
                'gateway_transaction_id' => (string) ($verified['id'] ?? ''),
                'paid_at' => now(),
                'gateway_response' => [
                    'id' => $verified['id'] ?? null,
                    'status' => 'success',
                    'amount' => $verified['amount'] ?? null,
                    'currency' => $verified['currency'] ?? null,
                ],
            ]);

            $this->fulfillPurchase($locked);
        });
    }

    private function handlePaystackChargeFailed(array $data): void
    {
        $reference = $data['reference'] ?? null;
        if (!$reference) return;

        Payment::where('payment_reference', $reference)
            ->whereIn('gateway', ['paystack', 'mobile_money'])
            ->where('status', 'pending')
            ->update([
                'status' => 'failed',
                'failure_reason' => 'Payment failed at Paystack',
            ]);
    }

    private function fulfillPurchase(Payment $payment): void
    {
        if ($payment->course_id) {
            // Activate or create the enrollment only after provider verification.
            $enrollment = Enrollment::firstOrNew([
                'user_id' => $payment->user_id,
                'course_id' => $payment->course_id,
            ]);
            $enrollment->fill([
                'status' => 'active',
                'enrollment_type' => 'purchased',
                'price_paid' => $payment->amount,
                'currency' => $payment->currency,
                'expires_at' => null,
                'enrolled_at' => now(),
                'started_at' => now(),
            ]);
            $enrollment->save();

            $payment->update(['metadata' => array_merge($payment->metadata ?? [], ['enrollment_id' => $enrollment->id])]);

            // Send notification
            \App\Models\Notification::createForUser(
                $payment->user_id,
                'enrollment_created',
                $enrollment,
                ['course_title' => $payment->course->title]
            );
        } elseif ($payment->learning_path_id) {
            // Create learning path enrollment
            $enrollment = \\App\\Models\\LearningPathEnrollment::firstOrNew([
                'user_id' => $payment->user_id,
                'learning_path_id' => $payment->learning_path_id,
            ]);
            $enrollment->fill([
                'status' => 'active',
                'enrolled_at' => now(),
                'started_at' => now(),
            ]);
            $enrollment->save();

            // Enroll in all courses in the path and remember only newly-created records for refunds.
            $courseIds = $payment->learningPath->courses()->where('courses.status', 'published')->pluck('id');
            $bundleEnrollmentIds = [];
            foreach ($courseIds as $courseId) {
                $courseEnrollment = Enrollment::firstOrNew([
                    'user_id' => $payment->user_id,
                    'course_id' => $courseId,
                ]);
                $shouldActivate = !$courseEnrollment->exists
                    || in_array($courseEnrollment->status, ['refunded', 'expired', 'dropped'], true);

                if ($shouldActivate) {
                    $courseEnrollment->fill([
                        'status' => 'active',
                        'enrollment_type' => 'purchased',
                        'price_paid' => 0,
                        'currency' => $payment->currency,
                        'expires_at' => null,
                        'enrolled_at' => now(),
                        'started_at' => now(),
                    ]);
                    $courseEnrollment->save();
                    $bundleEnrollmentIds[] = $courseEnrollment->id;
                }
            }

            $payment->update([
                'metadata' => array_merge($payment->metadata ?? [], [
                    'enrollment_id' => $enrollment->id,
                    'bundle_enrollment_ids' => $bundleEnrollmentIds,
                ]),
            ]);
        } elseif ($payment->subscription_id) {
            $subscription = Subscription::find($payment->subscription_id);
            if (!$subscription) {
                throw new \RuntimeException('The purchased subscription plan no longer exists.');
            }

            $periodStart = now();
            $periodEnd = $subscription->interval === 'year'
                ? $periodStart->copy()->addYear()
                : $periodStart->copy()->addMonth();

            $userSubscription = UserSubscription::create([
                'user_id' => $payment->user_id,
                'subscription_id' => $subscription->id,
                'status' => 'active',
                'gateway_customer_id' => $payment->gateway_customer_id,
                'current_period_start' => $periodStart,
                'current_period_end' => $periodEnd,
            ]);

            $payment->update([
                'metadata' => array_merge($payment->metadata ?? [], [
                    'user_subscription_id' => $userSubscription->id,
                    'subscription_period_end' => $periodEnd->toISOString(),
                ]),
            ]);
        }

        // Record coupon usage
        if (!empty($payment->metadata['coupon_code'])) {
            $coupon = Coupon::where('code', $payment->metadata['coupon_code'])->first();
            if ($coupon) {
                $coupon->recordUsage($payment->user_id, $payment->id);
            }
        }
    }

    public function validateCoupon(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'code' => 'required|string|max:50',
            'course_id' => 'nullable|exists:courses,id|required_without_all:learning_path_id,subscription_id',
            'learning_path_id' => 'nullable|exists:learning_paths,id|required_without_all:course_id,subscription_id',
            'subscription_id' => 'nullable|exists:subscriptions,id|required_without_all:course_id,learning_path_id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $targets = array_filter([$request->input('course_id'), $request->input('learning_path_id'), $request->input('subscription_id')], fn ($value) => $value !== null && $value !== '');
        if (count($targets) !== 1) {
            return response()->json(['success' => false, 'message' => 'Select exactly one purchase target.'], 422);
        }

        $coupon = Coupon::where('code', strtoupper(trim($request->code)))->first();

        if (!$coupon || !$coupon->isValid()) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired coupon code',
            ], 404);
        }

        $user = Auth::user();
        if (!$coupon->canUserUse($user->id)) {
            return response()->json([
                'success' => false,
                'message' => 'Coupon usage limit reached for this user',
            ], 422);
        }

        $appliesTo = $request->course_id ? 'course' : ($request->learning_path_id ? 'learning_path' : 'subscription');
        $appliesId = $request->course_id ?? $request->learning_path_id ?? $request->subscription_id;

        if (!$coupon->canApplyTo($appliesTo, $appliesId)) {
            return response()->json([
                'success' => false,
                'message' => 'Coupon not applicable to this item',
            ], 422);
        }

        $amount = 0;
        if ($request->course_id) {
            $course = Course::where('status', 'published')->find($request->course_id);
            if (!$course) {
                return response()->json(['success' => false, 'message' => 'Course not found or unpublished'], 404);
            }
            $amount = $course->effective_price;
        } elseif ($request->learning_path_id) {
            $path = \App\Models\LearningPath::where('status', 'published')->find($request->learning_path_id);
            if (!$path) {
                return response()->json(['success' => false, 'message' => 'Learning path not found or unpublished'], 404);
            }
            $pathCourses = $path->courses()->where('courses.status', 'published')
                ->get(['courses.id', 'courses.price', 'courses.sale_price', 'courses.price_type', 'courses.currency']);
            $currencies = $pathCourses->pluck('currency')->filter()->unique();
            if ($currencies->count() > 1) {
                return response()->json(['success' => false, 'message' => 'Learning path courses must use the same currency'], 422);
            }
            $amount = $pathCourses->sum(fn ($course) => $course->effective_price);
        } elseif ($request->subscription_id) {
            $plan = Subscription::where('is_active', true)->find($request->subscription_id);
            $amount = (float) ($plan?->price ?? 0);
        }

        if ($amount < (float) $coupon->minimum_amount) {
            return response()->json([
                'success' => false,
                'message' => 'Purchase does not meet the coupon minimum amount',
            ], 422);
        }

        $discount = $coupon->calculateDiscount($amount);

        return response()->json([
            'success' => true,
            'data' => [
                'coupon' => $coupon,
                'discount' => $discount,
                'final_amount' => max(0, $amount - $discount),
            ],
        ]);
    }

    public function show(Payment $payment): JsonResponse
    {
        if ($payment->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $payment->load(['user', 'course', 'learningPath']);

        return response()->json([
            'success' => true,
            'data' => $payment,
        ]);
    }

    public function showByReference(Request $request, string $reference): JsonResponse
    {
        $payment = Payment::where('payment_reference', $reference)
            ->where('user_id', $request->user()->id)
            ->first();

        if (!$payment) {
            return response()->json(['success' => false, 'message' => 'Payment not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'payment_reference' => $payment->payment_reference,
                'status' => $payment->status,
                'amount' => $payment->amount,
                'currency' => $payment->currency,
                'paid_at' => $payment->paid_at,
            ],
        ]);
    }

    public function receipt(Payment $payment): JsonResponse
    {
        if ($payment->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($payment->status !== 'completed') {
            return response()->json([
                'success' => false,
                'message' => 'Payment not completed',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'receipt_number' => 'RCT-' . $payment->payment_reference,
                'date' => $payment->paid_at?->format('F j, Y'),
                'amount' => $payment->amount,
                'currency' => $payment->currency,
                'gateway' => $payment->gateway,
                'user' => $payment->user->name,
                'email' => $payment->user->email,
                'items' => $payment->course
                    ? [['name' => $payment->course->title, 'amount' => $payment->amount]]
                    : [['name' => $payment->learningPath->title, 'amount' => $payment->amount]],
            ],
        ]);
    }

    // Admin methods
    public function adminIndex(Request $request): JsonResponse
    {
        $query = Payment::with(['user', 'course', 'learningPath'])
            ->latest();

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('gateway')) {
            $query->where('gateway', $request->gateway);
        }
        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }
        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $perPage = min($request->get('per_page', 20), 100);
        $payments = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $payments,
        ]);
    }

    public function adminShow(Payment $payment): JsonResponse
    {
        $payment->load(['user', 'course', 'learningPath']);

        return response()->json([
            'success' => true,
            'data' => $payment,
        ]);
    }

    public function refund(Request $request, Payment $payment): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'reason' => 'required|string|max:500',
            'amount' => 'nullable|numeric|gt:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($payment->status !== 'completed' || !in_array($payment->gateway, ['stripe', 'paystack', 'mobile_money'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Only completed Stripe or Paystack payments can be refunded.',
            ], 422);
        }

        try {
            $result = DB::transaction(function () use ($request, $payment) {
                $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
                if (!$locked || $locked->status !== 'completed') {
                    return ['error' => 'Payment is no longer eligible for a refund.', 'status' => 409];
                }

                $metadata = $locked->metadata ?? [];
                $refundRequests = $metadata['refund_requests'] ?? [];
                $alreadyRequested = collect($refundRequests)
                    ->whereIn('status', ['pending', 'succeeded'])
                    ->sum(fn ($refund) => (float) ($refund['amount'] ?? 0));
                $remaining = max(0, (float) $locked->amount - $alreadyRequested);
                $refundAmount = (float) ($request->input('amount') ?? $remaining);

                if ($refundAmount <= 0 || $refundAmount > $remaining) {
                    return ['error' => 'Refund amount exceeds the remaining refundable balance.', 'status' => 422];
                }

                $minorAmount = $this->toMinorUnits($refundAmount, $locked->currency);
                if ($locked->gateway === 'stripe') {
                    $secret = config('services.stripe.secret');
                    if (!$secret || !$locked->gateway_transaction_id) {
                        return ['error' => 'Stripe refund configuration or transaction reference is missing.', 'status' => 503];
                    }

                    $provider = Http::withToken($secret)->asForm()->timeout(20)->post('https://api.stripe.com/v1/refunds', [
                        'payment_intent' => $locked->gateway_transaction_id,
                        'amount' => $minorAmount,
                        'reason' => 'requested_by_customer',
                    ])->throw()->json();

                    if (empty($provider['id']) || !in_array($provider['status'] ?? '', ['pending', 'succeeded'], true)) {
                        throw new \RuntimeException('Stripe did not confirm refund creation.');
                    }
                } else {
                    $secret = config('services.paystack.secret');
                    if (!$secret || !$locked->gateway_transaction_id) {
                        return ['error' => 'Paystack refund configuration or transaction reference is missing.', 'status' => 503];
                    }

                    $provider = Http::withToken($secret)->acceptJson()->timeout(20)->post('https://api.paystack.co/refund', [
                        'transaction' => $locked->gateway_transaction_id,
                        'amount' => $minorAmount,
                        'customer_note' => $request->input('reason'),
                    ])->throw()->json();

                    if (empty($provider['status']) || empty($provider['data']['id'])) {
                        throw new \RuntimeException('Paystack did not accept the refund request.');
                    }
                }

                $refundRequests[] = [
                    'provider' => $locked->gateway,
                    'provider_refund_id' => $provider['id'] ?? $provider['data']['id'] ?? null,
                    'amount' => $refundAmount,
                    'currency' => $locked->currency,
                    'reason' => $request->input('reason'),
                    'status' => 'pending',
                    'requested_at' => now()->toISOString(),
                ];
                $metadata['refund_requests'] = $refundRequests;
                $metadata['refund_amount_requested'] = $alreadyRequested + $refundAmount;
                $locked->update(['metadata' => $metadata]);

                return ['payment' => $locked->fresh(), 'provider_status' => $provider['status'] ?? $provider['data']['status'] ?? 'pending'];
            });
        } catch (\Throwable $exception) {
            Log::error('Provider refund initialization failed', [
                'payment_reference' => $payment->payment_reference,
                'gateway' => $payment->gateway,
            ]);

            return response()->json([
                'success' => false,
                'message' => 'The payment provider could not accept the refund request.',
            ], 502);
        }

        if (isset($result['error'])) {
            return response()->json(['success' => false, 'message' => $result['error']], $result['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Refund request submitted to the payment provider. The payment remains active until provider confirmation.',
            'data' => [
                'payment' => $result['payment'],
                'provider_status' => $result['provider_status'],
            ],
        ], 202);
    }

    public function couponsIndex(Request $request): JsonResponse
    {
        $query = Coupon::latest();

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $perPage = min($request->get('per_page', 20), 100);
        $coupons = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $coupons,
        ]);
    }

    public function createCoupon(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'code' => 'required|string|max:50|unique:coupons',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'discount_type' => 'required|in:percentage,fixed_amount',
            'discount_value' => 'required|numeric|min:0',
            'minimum_amount' => 'nullable|numeric|min:0',
            'maximum_discount' => 'nullable|numeric|min:0',
            'applies_to' => 'required|in:all,specific_courses,specific_paths,subscriptions',
            'applicable_ids' => 'nullable|array',
            'usage_limit' => 'nullable|integer|min:1',
            'usage_limit_per_user' => 'nullable|integer|min:1',
            'valid_from' => 'nullable|date',
            'valid_until' => 'nullable|date|after:valid_from',
            'is_active' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $coupon = Coupon::create($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Coupon created successfully',
            'data' => $coupon,
        ], 201);
    }

    public function updateCoupon(Request $request, Coupon $coupon): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'code' => 'sometimes|string|max:50|unique:coupons,code,' . $coupon->id,
            'name' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'discount_type' => 'sometimes|in:percentage,fixed_amount',
            'discount_value' => 'sometimes|numeric|min:0',
            'minimum_amount' => 'nullable|numeric|min:0',
            'maximum_discount' => 'nullable|numeric|min:0',
            'applies_to' => 'sometimes|in:all,specific_courses,specific_paths,subscriptions',
            'applicable_ids' => 'nullable|array',
            'usage_limit' => 'nullable|integer|min:1',
            'usage_limit_per_user' => 'nullable|integer|min:1',
            'valid_from' => 'nullable|date',
            'valid_until' => 'nullable|date|after:valid_from',
            'is_active' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $coupon->update($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Coupon updated successfully',
            'data' => $coupon,
        ]);
    }

    public function deleteCoupon(Coupon $coupon): JsonResponse
    {
        $coupon->delete();

        return response()->json([
            'success' => true,
            'message' => 'Coupon deleted successfully',
        ]);
    }
}