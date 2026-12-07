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

        // Apply coupon if provided
        $coupon = null;
        $discount = 0;
        if ($request->coupon_code) {
            $coupon = Coupon::where('code', $request->coupon_code)->first();
            if ($coupon && $coupon->isValid() && $coupon->canUserUse($user->id)) {
                $appliesTo = $course ? 'course' : 'learning_path';
                $appliesId = $course?->id ?? $learningPath?->id;
                if ($coupon->canApplyTo($appliesTo, $appliesId)) {
                    $discount = $coupon->calculateDiscount($amount);
                    $amount = max(0, $amount - $discount);
                }
            }
        }

        // Create payment record
        $payment = Payment::create([
            'payment_reference' => 'PAY_' . Str::random(16),
            'user_id' => $user->id,
            'course_id' => $course?->id,
            'learning_path_id' => $learningPath?->id,
            'type' => $type,
            'amount' => $amount,
            'currency' => $currency,
            'gateway' => $request->payment_method,
            'status' => 'pending',
            'metadata' => [
                'original_amount' => $course?->effective_price ?? $learningPath?->courses()->sum('price') ?? 0,
                'discount' => $discount,
                'coupon_code' => $coupon?->code,
            ],
        ]);

        // Generate client token / payment intent based on gateway
        $clientData = $this->prepareGatewayPayment($payment, $request->payment_method, $user);

        return response()->json([
            'success' => true,
            'message' => 'Payment initialized',
            'data' => [
                'payment' => $payment,
                'client_token' => $clientData['client_token'] ?? null,
                'payment_intent' => $clientData['payment_intent'] ?? null,
                'paystack_key' => $clientData['paystack_key'] ?? null,
                'redirect_url' => $clientData['redirect_url'] ?? null,
            ],
        ]);
    }

    private function prepareGatewayPayment(Payment $payment, string $gateway, User $user): array
    {
        switch ($gateway) {
            case 'stripe':
                // In production, create Stripe PaymentIntent
                // $stripe = new \Stripe\StripeClient(config('services.stripe.secret'));
                // $intent = $stripe->paymentIntents->create([
                //     'amount' => $payment->amount * 100, // cents
                //     'currency' => strtolower($payment->currency),
                //     'metadata' => ['payment_reference' => $payment->payment_reference],
                //     'receipt_email' => $user->email,
                // ]);
                // return ['payment_intent' => $intent->client_secret];

                return [
                    'payment_intent' => 'pi_test_' . Str::random(24),
                    'publishable_key' => config('services.stripe.key'),
                ];

            case 'paystack':
                // In production, initialize Paystack transaction
                // $paystack = new \Paystack(config('services.paystack.secret'));
                // $response = $paystack->transaction->initialize([
                //     'amount' => $payment->amount * 100, // kobo
                //     'email' => $user->email,
                //     'reference' => $payment->payment_reference,
                //     'currency' => $payment->currency,
                //     'callback_url' => config('app.url') . '/payment/callback',
                // ]);
                // return ['redirect_url' => $response['data']['authorization_url']];

                return [
                    'redirect_url' => 'https://checkout.paystack.com/test_' . Str::random(20),
                    'paystack_key' => config('services.paystack.public_key'),
                ];

            case 'mobile_money':
                // In production, charge mobile money via Paystack
                return [
                    'redirect_url' => 'https://checkout.paystack.com/mobile_money_test_' . Str::random(20),
                ];

            default:
                return [];
        }
    }

    public function stripeWebhook(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $sigHeader = $request->header('Stripe-Signature');
        $endpointSecret = config('services.stripe.webhook_secret');

        // In production, verify webhook signature
        // $event = \Stripe\Webhook::constructEvent($payload, $sigHeader, $endpointSecret);

        $event = json_decode($payload, true);

        if (!$event) {
            return response()->json(['success' => false], 400);
        }

        // Handle the event
        switch ($event['type']) {
            case 'payment_intent.succeeded':
                $this->handleStripePaymentSuccess($event['data']['object']);
                break;
            case 'payment_intent.payment_failed':
                $this->handleStripePaymentFailed($event['data']['object']);
                break;
        }

        return response()->json(['success' => true]);
    }

    private function handleStripePaymentSuccess(array $paymentIntent): void
    {
        $reference = $paymentIntent['metadata']['payment_reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)->first();
        if (!$payment || $payment->status === 'completed') return;

        DB::transaction(function () use ($payment, $paymentIntent) {
            $payment->update([
                'status' => 'completed',
                'gateway_transaction_id' => $paymentIntent['id'],
                'paid_at' => now(),
                'gateway_response' => $paymentIntent,
            ]);

            $this->fulfillPurchase($payment);
        });
    }

    private function handleStripePaymentFailed(array $paymentIntent): void
    {
        $reference = $paymentIntent['metadata']['payment_reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)->first();
        if (!$payment) return;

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

        // In production, verify signature
        // $hash = hash_hmac('sha512', $payload, $secret);
        // if (!hash_equals($hash, $signature)) {
        //     return response()->json(['success' => false], 400);
        // }

        $event = json_decode($payload, true);

        if (!$event || !isset($event['event'])) {
            return response()->json(['success' => false], 400);
        }

        switch ($event['event']) {
            case 'charge.success':
                $this->handlePaystackChargeSuccess($event['data']);
                break;
            case 'charge.failed':
                $this->handlePaystackChargeFailed($event['data']);
                break;
        }

        return response()->json(['success' => true]);
    }

    private function handlePaystackChargeSuccess(array $data): void
    {
        $reference = $data['reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)->first();
        if (!$payment || $payment->status === 'completed') return;

        DB::transaction(function () use ($payment, $data) {
            $payment->update([
                'status' => 'completed',
                'gateway_transaction_id' => $data['id'] ?? null,
                'paid_at' => now(),
                'gateway_response' => $data,
            ]);

            $this->fulfillPurchase($payment);
        });
    }

    private function handlePaystackChargeFailed(array $data): void
    {
        $reference = $data['reference'] ?? null;
        if (!$reference) return;

        $payment = Payment::where('payment_reference', $reference)->first();
        if (!$payment) return;

        $payment->update([
            'status' => 'failed',
            'failure_reason' => $data['gateway_response'] ?? 'Payment failed',
            'gateway_response' => $data,
        ]);
    }

    private function fulfillPurchase(Payment $payment): void
    {
        if ($payment->course_id) {
            // Create enrollment
            $enrollment = Enrollment::create([
                'user_id' => $payment->user_id,
                'course_id' => $payment->course_id,
                'status' => 'active',
                'enrollment_type' => 'purchased',
                'price_paid' => $payment->amount,
                'currency' => $payment->currency,
                'enrolled_at' => now(),
                'started_at' => now(),
            ]);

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
            $enrollment = \App\Models\LearningPathEnrollment::create([
                'user_id' => $payment->user_id,
                'learning_path_id' => $payment->learning_path_id,
                'status' => 'active',
                'enrolled_at' => now(),
                'started_at' => now(),
            ]);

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