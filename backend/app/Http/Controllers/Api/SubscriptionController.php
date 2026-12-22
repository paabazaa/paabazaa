<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Models\UserSubscription;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class SubscriptionController extends Controller
{
    public function index(): JsonResponse
    {
        $subscriptions = Subscription::where('is_active', true)
            ->orderBy('interval')
            ->orderBy('price')
            ->get();

        // Add user's current subscription status
        $user = Auth::user();
        $userSub = $user->activeSubscription;

        return response()->json([
            'success' => true,
            'data' => [
                'subscriptions' => $subscriptions,
                'current_subscription' => $userSub,
            ],
        ]);
    }

    public function subscribe(Request $request, Subscription $subscription): JsonResponse
    {
        $user = Auth::user();
        $validator = Validator::make($request->all(), [
            'payment_method' => 'sometimes|in:stripe,paystack,mobile_money',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if (!$subscription->is_active) {
            return response()->json(['success' => false, 'message' => 'Subscription plan is not available'], 422);
        }

        $existingSub = $user->activeSubscription;
        if ($existingSub && $existingSub->hasAccess()) {
            return response()->json(['success' => false, 'message' => 'You already have an active subscription. Cancel it first before subscribing to a new plan.'], 422);
        }

        if ((float) $subscription->price <= 0) {
            $now = now();
            $periodEnd = $subscription->interval === 'year' ? $now->copy()->addYear() : $now->copy()->addMonth();
            $userSubscription = UserSubscription::create([
                'user_id' => $user->id,
                'subscription_id' => $subscription->id,
                'status' => $subscription->trial_days > 0 ? 'trialing' : 'active',
                'current_period_start' => $now,
                'current_period_end' => $periodEnd,
                'trial_ends_at' => $subscription->trial_days > 0 ? $now->copy()->addDays($subscription->trial_days) : null,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Free subscription activated',
                'data' => $userSubscription->load('subscription'),
            ], 201);
        }

        $gateway = $request->input('payment_method', 'stripe');
        $payment = Payment::create([
            'payment_reference' => 'SUB_' . Str::random(24),
            'user_id' => $user->id,
            'subscription_id' => $subscription->id,
            'type' => 'subscription',
            'amount' => $subscription->price,
            'currency' => strtoupper($subscription->currency),
            'gateway' => $gateway,
            'status' => 'pending',
            'metadata' => ['subscription_interval' => $subscription->interval],
        ]);

        try {
            $clientData = $this->prepareGatewayPayment($payment, $gateway, $user, $subscription);
            if ($gateway === 'stripe' && !empty($clientData['payment_intent_id'])) {
                $payment->update(['gateway_transaction_id' => $clientData['payment_intent_id']]);
            }
        } catch (\\Throwable $exception) {
            $payment->update(['status' => 'failed', 'failure_reason' => 'Gateway initialization failed']);
            Log::error('Subscription payment initialization failed', [
                'payment_reference' => $payment->payment_reference,
                'gateway' => $gateway,
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Payment provider is temporarily unavailable. Please try again later.',
            ], 502);
        }

        return response()->json([
            'success' => true,
            'message' => 'Subscription payment initialized',
            'data' => [
                'payment' => $payment,
                'subscription' => $subscription,
                'payment_intent' => $clientData['payment_intent'] ?? null,
                'publishable_key' => $clientData['publishable_key'] ?? null,
                'redirect_url' => $clientData['redirect_url'] ?? null,
                'paystack_key' => $clientData['paystack_key'] ?? null,
            ],
        ]);
    }

    private function prepareGatewayPayment(Payment $payment, string $gateway, User $user, Subscription $subscription): array
    {
        if ($gateway === 'stripe') {
            $secret = config('services.stripe.secret');
            if (!$secret) throw new \\RuntimeException('Stripe is not configured.');

            $response = Http::withToken($secret)->asForm()->timeout(20)
                ->post('https://api.stripe.com/v1/payment_intents', [
                    'amount' => $this->toMinorUnits((float) $payment->amount, $payment->currency),
                    'currency' => strtolower($payment->currency),
                    'automatic_payment_methods[enabled]' => 'true',
                    'metadata[payment_reference]' => $payment->payment_reference,
                    'metadata[subscription_id]' => (string) $subscription->id,
                    'receipt_email' => $user->email,
                ])->throw()->json();

            if (empty($response['id']) || empty($response['client_secret'])) {
                throw new \\RuntimeException('Stripe did not return a valid PaymentIntent.');
            }

            return [
                'payment_intent' => $response['client_secret'],
                'payment_intent_id' => $response['id'],
                'publishable_key' => config('services.stripe.key'),
            ];
        }

        if (in_array($gateway, ['paystack', 'mobile_money'], true)) {
            $secret = config('services.paystack.secret');
            if (!$secret) throw new \\RuntimeException('Paystack is not configured.');

            $response = Http::withToken($secret)->acceptJson()->timeout(20)
                ->post('https://api.paystack.co/transaction/initialize', [
                    'email' => $user->email,
                    'amount' => $this->toMinorUnits((float) $payment->amount, $payment->currency),
                    'currency' => strtoupper($payment->currency),
                    'reference' => $payment->payment_reference,
                    'callback_url' => config('app.frontend_url', env('FRONTEND_URL', config('app.url'))) . '/payment/callback',
                    'metadata' => [
                        'payment_reference' => $payment->payment_reference,
                        'subscription_id' => $subscription->id,
                        'user_id' => $user->id,
                    ],
                ])->throw()->json();

            if (empty($response['status']) || empty($response['data']['authorization_url'])) {
                throw new \\RuntimeException('Paystack did not return a valid checkout URL.');
            }

            return [
                'redirect_url' => $response['data']['authorization_url'],
                'paystack_key' => config('services.paystack.public_key'),
            ];
        }

        throw new \\RuntimeException('Unsupported payment gateway.');
    }

    private function toMinorUnits(float $amount, string $currency): int
    {
        $zeroDecimal = ['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];
        return (int) round($amount * (in_array(strtoupper($currency), $zeroDecimal, true) ? 1 : 100));
    }

    public function cancel(UserSubscription $userSubscription): JsonResponse
    {
        $user = Auth::user();

        if ($userSubscription->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if (!$userSubscription->hasAccess()) {
            return response()->json([
                'success' => false,
                'message' => 'No active subscription to cancel',
            ], 422);
        }

        // Cancel at period end
        $userSubscription->update([
            'cancel_at_period_end' => true,
            'cancelled_at' => now(),
        ]);

        // In production, cancel via Stripe/Paystack
        // $stripe->subscriptions->update($userSubscription->gateway_subscription_id, [
        //     'cancel_at_period_end' => true,
        // ]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription will be cancelled at the end of the current billing period',
            'data' => $userSubscription->fresh(),
        ]);
    }

    public function resume(UserSubscription $userSubscription): JsonResponse
    {
        $user = Auth::user();

        if ($userSubscription->user_id !== $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($userSubscription->status !== 'cancelled' && !$userSubscription->cancel_at_period_end) {
            return response()->json([
                'success' => false,
                'message' => 'Subscription is not scheduled for cancellation',
            ], 422);
        }

        $userSubscription->update([
            'cancel_at_period_end' => false,
            'cancelled_at' => null,
        ]);

        // In production, resume via Stripe/Paystack
        // $stripe->subscriptions->update($userSubscription->gateway_subscription_id, [
        //     'cancel_at_period_end' => false,
        // ]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription resumed successfully',
            'data' => $userSubscription->fresh(),
        ]);
    }

    // Admin methods
    public function adminIndex(Request $request): JsonResponse
    {
        $query = Subscription::orderBy('interval')->orderBy('price');

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $perPage = min($request->get('per_page', 20), 100);
        $subscriptions = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $subscriptions,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:subscriptions',
            'description' => 'nullable|string',
            'interval' => 'required|in:month,year',
            'price' => 'required|numeric|min:0',
            'currency' => 'required|string|size:3',
            'features' => 'nullable|array',
            'trial_days' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
            'stripe_price_id' => 'nullable|string',
            'paystack_plan_code' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $subscription = Subscription::create($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Subscription plan created successfully',
            'data' => $subscription,
        ], 201);
    }

    public function update(Request $request, Subscription $subscription): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'price' => 'sometimes|numeric|min:0',
            'currency' => 'sometimes|string|size:3',
            'features' => 'nullable|array',
            'trial_days' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
            'stripe_price_id' => 'nullable|string',
            'paystack_plan_code' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $subscription->update($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Subscription updated successfully',
            'data' => $subscription,
        ]);
    }

    public function destroy(Subscription $subscription): JsonResponse
    {
        // Check if any users are subscribed
        if ($subscription->userSubscriptions()->where('hasAccess', true)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete subscription with active subscribers',
            ], 422);
        }

        $subscription->delete();

        return response()->json([
            'success' => true,
            'message' => 'Subscription deleted successfully',
        ]);
    }
}