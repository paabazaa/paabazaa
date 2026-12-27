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
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;
use App\Services\GatewayNotConfigured;
use App\Services\PaymentGateway;
use App\Services\WebhookSignature;

class PaymentController extends Controller
{
    public function checkout(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'course_id' => 'required_if:learning_path_id,null|exists:courses,id',
            'learning_path_id' => 'required_if:course_id,null|exists:learning_paths,id',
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

        $course = null;
        $learningPath = null;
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

            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already enrolled in this course',
                ], 422);
            }

            $amount = $course->effective_price;
            $currency = $course->currency ?? 'USD';
            $type = 'course_purchase';
        } elseif ($request->learning_path_id) {
            $learningPath = \App\Models\LearningPath::find($request->learning_path_id);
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

            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already enrolled in this learning path',
                ], 422);
            }

            // Calculate learning path price (sum of course prices or fixed price)
            $amount = $learningPath->courses()->sum('price');
            $currency = 'USD';
            $type = 'bundle';
        }

        if ($amount <= 0) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid amount',
            ], 422);
        }

        $originalAmount = (float) $amount;

        // Create the payment first, at the full server-calculated price.
        $payment = DB::transaction(function () use ($request, $user, $course, $learningPath, $type, $amount, $currency, $originalAmount) {
            return Payment::create([
                'payment_reference' => 'PAY_' . Str::random(16),
                'user_id' => $user->id,
                'course_id' => $course?->id,
                'learning_path_id' => $learningPath?->id,
                'type' => $type,
                'amount' => $amount,
                'currency' => $currency,
                'gateway' => $request->payment_method,
                'status' => 'pending',
                'metadata' => ['original_amount' => $originalAmount, 'discount' => 0, 'coupon_code' => null],
            ]);
        });

        // Apply a coupon only if one redemption could be reserved atomically for this payment.
        if ($request->coupon_code) {
            $coupon = Coupon::where('code', $request->coupon_code)->first();
            $appliesTo = $course ? 'course' : 'learning_path';
            $appliesId = $course?->id ?? $learningPath?->id;
            if ($coupon && $coupon->canApplyTo($appliesTo, $appliesId)
                && $originalAmount >= (float) $coupon->minimum_amount
                && $coupon->redeem($user->id, $payment->id)) {
                $discount = round($coupon->calculateDiscount($originalAmount), 2);
                $payment->update([
                    'amount' => max(0, $originalAmount - $discount),
                    'metadata' => array_merge($payment->metadata, ['discount' => $discount, 'coupon_code' => $coupon->code]),
                ]);
            }
        }

        // A coupon can bring the price to zero. Nothing is charged, so there is nothing to confirm with a provider.
        if ((float) $payment->amount <= 0) {
            $this->completePayment($payment, 'coupon-' . $payment->payment_reference, ['note' => 'fully discounted, no charge']);

            return response()->json([
                'success' => true,
                'message' => 'Enrolled. No payment was needed.',
                'data' => ['payment' => $payment->fresh(), 'client_token' => null, 'payment_intent' => null, 'paystack_key' => null, 'redirect_url' => null],
            ]);
        }

        try {
            $clientData = $this->prepareGatewayPayment($payment, $request->payment_method, $user);
        } catch (GatewayNotConfigured $e) {
            $this->failPayment($payment, 'gateway_not_configured');

            return response()->json(['success' => false, 'message' => 'This payment method is not available right now.'], 503);
        } catch (\Throwable $e) {
            report($e);
            $this->failPayment($payment, 'gateway_error');

            return response()->json(['success' => false, 'message' => 'We could not start the payment. Please try again.'], 502);
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment initialized',
            'data' => [
                'payment' => $payment->fresh(),
                'client_token' => $clientData['client_token'] ?? null,
                'payment_intent' => $clientData['payment_intent'] ?? null,
                'paystack_key' => $clientData['paystack_key'] ?? null,
                'redirect_url' => $clientData['redirect_url'] ?? null,
            ],
        ]);
    }

    /** Creates the real payment with the provider. There are no fake or test tokens here. */
    private function prepareGatewayPayment(Payment $payment, string $gateway, User $user): array
    {
        $gw = app(PaymentGateway::class);

        switch ($gateway) {
            case 'stripe':
                $intent = $gw->createStripeIntent($payment, $user);
                return ['payment_intent' => $intent['payment_intent'], 'publishable_key' => config('services.stripe.key')];

            case 'paystack':
                return $gw->initializePaystack($payment, $user) + ['paystack_key' => config('services.paystack.public_key')];

            case 'mobile_money':
                return $gw->initializePaystack($payment, $user, 'mobile_money') + ['paystack_key' => config('services.paystack.public_key')];

            default:
                return [];
        }
    }

    /**
     * Stripe calls this endpoint. It is public on purpose (Stripe has no login), so the signature is the lock:
     * a request without a valid signature is rejected before anything is read from it.
     */
    public function stripeWebhook(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $verified = WebhookSignature::stripe($payload, $request->header('Stripe-Signature'), (string) config('services.stripe.webhook_secret'));
        if (!$verified) {
            return response()->json(['success' => false, 'message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true);
        if (!is_array($event) || !isset($event['type'])) {
            return response()->json(['success' => false], 400);
        }

        $object = $event['data']['object'] ?? [];
        $reference = $object['metadata']['payment_reference'] ?? null;
        $payment = $reference ? Payment::where('payment_reference', $reference)->where('gateway', 'stripe')->first() : null;
        if (!$payment) {
            return response()->json(['success' => true]); // not ours; acknowledge so Stripe stops retrying
        }

        try {
            if ($event['type'] === 'payment_intent.succeeded') {
                // Do not trust the webhook body for the money: ask Stripe directly.
                $report = app(PaymentGateway::class)->fetchStripeIntent((string) ($object['id'] ?? ''));
                if ($report && PaymentGateway::reportMatches('stripe', $report, $payment)) {
                    $this->completePayment($payment, (string) $report['id'], $report);
                } else {
                    Log::warning('Stripe payment did not match our record', ['payment' => $payment->payment_reference]);
                    $this->failPayment($payment, 'verification_mismatch');
                }
            } elseif ($event['type'] === 'payment_intent.payment_failed') {
                $this->failPayment($payment, $object['last_payment_error']['message'] ?? 'Payment failed');
            }
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['success' => false], 500); // provider will retry
        }

        return response()->json(['success' => true]);
    }

    public function paystackWebhook(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $verified = WebhookSignature::paystack($payload, $request->header('x-paystack-signature'), (string) config('services.paystack.secret'));
        if (!$verified) {
            return response()->json(['success' => false, 'message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true);
        if (!is_array($event) || !isset($event['event'])) {
            return response()->json(['success' => false], 400);
        }

        $reference = $event['data']['reference'] ?? null;
        $payment = $reference ? Payment::where('payment_reference', $reference)->whereIn('gateway', ['paystack', 'mobile_money'])->first() : null;
        if (!$payment) {
            return response()->json(['success' => true]);
        }

        try {
            if ($event['event'] === 'charge.success') {
                // Confirm with Paystack's own API before giving anything.
                $report = app(PaymentGateway::class)->fetchPaystackTransaction($payment->payment_reference);
                if ($report && PaymentGateway::reportMatches('paystack', $report, $payment)) {
                    $this->completePayment($payment, (string) ($report['id'] ?? $payment->payment_reference), $report);
                } else {
                    Log::warning('Paystack payment did not match our record', ['payment' => $payment->payment_reference]);
                    $this->failPayment($payment, 'verification_mismatch');
                }
            } elseif ($event['event'] === 'charge.failed') {
                $this->failPayment($payment, $event['data']['gateway_response'] ?? 'Payment failed');
            }
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['success' => false], 500);
        }

        return response()->json(['success' => true]);
    }

    /** Marks a payment paid and gives the purchase. Safe to call twice: the second call changes nothing. */
    private function completePayment(Payment $payment, string $transactionId, array $providerReport): void
    {
        DB::transaction(function () use ($payment, $transactionId, $providerReport) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
            if (!$locked || !in_array($locked->status, ['pending', 'processing'], true)) {
                return; // already completed, failed, cancelled or refunded
            }
            $locked->update([
                'status' => 'completed',
                'gateway_transaction_id' => $transactionId,
                'paid_at' => now(),
                'gateway_response' => $providerReport,
            ]);
            $this->fulfillPurchase($locked);
        });
    }

    /** A payment that never succeeded gives its coupon back. A completed payment can never be turned into a failed one. */
    private function failPayment(Payment $payment, string $reason): void
    {
        DB::transaction(function () use ($payment, $reason) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
            if (!$locked || !in_array($locked->status, ['pending', 'processing'], true)) {
                return;
            }
            $locked->update(['status' => 'failed', 'failure_reason' => $reason]);
            Coupon::release($locked->id);
        });
    }

    private function fulfillPurchase(Payment $payment): void
    {
        if ($payment->course_id) {
            // Create enrollment
            $enrollment = Enrollment::firstOrCreate(
                ['user_id' => $payment->user_id, 'course_id' => $payment->course_id],
                [
                    'status' => 'active',
                    'enrollment_type' => 'purchased',
                    'price_paid' => $payment->amount,
                    'currency' => $payment->currency,
                    'enrolled_at' => now(),
                    'started_at' => now(),
                ]
            );
            if ($enrollment->status !== 'active' && $enrollment->status !== 'completed') {
                $enrollment->update(['status' => 'active']);
            }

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
            $enrollment = \App\Models\LearningPathEnrollment::firstOrCreate(
                ['user_id' => $payment->user_id, 'learning_path_id' => $payment->learning_path_id],
                ['status' => 'active', 'enrolled_at' => now(), 'started_at' => now()]
            );

            $payment->update(['metadata' => array_merge($payment->metadata ?? [], ['enrollment_id' => $enrollment->id])]);

            // Enroll in all courses in the path
            $courseIds = $payment->learningPath->courses()->pluck('id');
            foreach ($courseIds as $courseId) {
                Enrollment::firstOrCreate([
                    'user_id' => $payment->user_id,
                    'course_id' => $courseId,
                ], [
                    'status' => 'active',
                    'enrollment_type' => 'bundle',
                    'price_paid' => 0,
                    'currency' => $payment->currency,
                    'enrolled_at' => now(),
                    'started_at' => now(),
                ]);
            }
        }
    }

    public function validateCoupon(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'code' => 'required|string',
            'course_id' => 'nullable|exists:courses,id',
            'learning_path_id' => 'nullable|exists:learning_paths,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $coupon = Coupon::where('code', $request->code)->first();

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

        $appliesTo = $request->course_id ? 'course' : 'learning_path';
        $appliesId = $request->course_id ?? $request->learning_path_id;

        if (!$coupon->canApplyTo($appliesTo, $appliesId)) {
            return response()->json([
                'success' => false,
                'message' => 'Coupon not applicable to this item',
            ], 422);
        }

        $amount = 0;
        if ($request->course_id) {
            $course = Course::find($request->course_id);
            $amount = $course?->effective_price ?? 0;
        } elseif ($request->learning_path_id) {
            $path = \App\Models\LearningPath::find($request->learning_path_id);
            $amount = $path?->courses()->sum('price') ?? 0;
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

        $perPage = $this->perPage($request, 20, 100, 'per_page');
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
            'reason' => 'required|string',
            'amount' => 'nullable|numeric|min:0|max:' . $payment->amount,
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($payment->status !== 'completed') {
            return response()->json([
                'success' => false,
                'message' => 'Only completed payments can be refunded',
            ], 422);
        }

        $refundAmount = $request->amount ?? $payment->amount;

        // In production, process refund via Stripe/Paystack
        // For now, just update status
        $payment->update([
            'status' => 'refunded',
            'refunded_at' => now(),
            'metadata' => array_merge($payment->metadata ?? [], [
                'refund_reason' => $request->reason,
                'refund_amount' => $refundAmount,
            ]),
        ]);

        // Revoke enrollment if full refund
        if ($refundAmount >= $payment->amount) {
            if ($payment->course_id) {
                Enrollment::where('user_id', $payment->user_id)
                    ->where('course_id', $payment->course_id)
                    ->where('status', 'active')
                    ->update(['status' => 'refunded']);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Refund processed successfully',
            'data' => $payment,
        ]);
    }

    public function couponsIndex(Request $request): JsonResponse
    {
        $query = Coupon::latest();

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $perPage = $this->perPage($request, 20, 100, 'per_page');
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
            'discount_value' => 'required|numeric|min:0|max:' . ($request->input('discount_type') === 'percentage' ? '100' : '1000000'),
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
            'discount_value' => 'sometimes|numeric|min:0|max:' . (($request->input('discount_type', $coupon->discount_type)) === 'percentage' ? '100' : '1000000'),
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