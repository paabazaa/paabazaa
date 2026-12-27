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

        if (!$subscription->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Subscription plan is not available',
            ], 422);
        }

        // Check if user already has active subscription
        $existingSub = $user->activeSubscription;
        if ($existingSub && $existingSub->hasAccess()) {
            if ($existingSub->subscription_id === $subscription->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already subscribed to this plan',
                ], 422);
            }

            return response()->json([
                'success' => false,
                'message' => 'You already have an active subscription. Cancel it first before subscribing to a new plan.',
            ], 422);
        }

        // Create payment for subscription
        $payment = Payment::create([
            'payment_reference' => 'SUB_' . Str::random(16),
            'user_id' => $user->id,
            'subscription_id' => $subscription->id,
            'type' => 'subscription',
            'amount' => $subscription->price,
            'currency' => $subscription->currency,
            'gateway' => $request->payment_method ?? 'stripe',
            'status' => 'pending',
        ]);

        // Prepare gateway payment
        $clientData = $this->prepareGatewayPayment($payment, $request->payment_method ?? 'stripe', $user, $subscription);

        return response()->json([
            'success' => true,
            'message' => 'Subscription payment initialized',
            'data' => [
                'payment' => $payment,
                'subscription' => $subscription,
                'client_token' => $clientData['client_token'] ?? null,
                'payment_intent' => $clientData['payment_intent'] ?? null,
                'redirect_url' => $clientData['redirect_url'] ?? null,
            ],
        ]);
    }

    private function prepareGatewayPayment(Payment $payment, string $gateway, User $user, Subscription $subscription): array
    {
        switch ($gateway) {
            case 'stripe':
                // Create Stripe subscription
                return [
                    'payment_intent' => 'pi_sub_test_' . Str::random(24),
                    'publishable_key' => config('services.stripe.key'),
                ];

            case 'paystack':
                return [
                    'redirect_url' => 'https://checkout.paystack.com/sub_test_' . Str::random(20),
                    'paystack_key' => config('services.paystack.public_key'),
                ];

            default:
                return [];
        }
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

        $perPage = $this->perPage($request, 20, 100, 'per_page');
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