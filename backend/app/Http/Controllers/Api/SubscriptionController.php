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
            $trialing = $subscription->trial_days > 0;
            $periodEnd = $trialing
                ? $now->copy()->addDays($subscription->trial_days)
                : ($subscription->interval === 'year' ? $now->copy()->addYear() : $now->copy()->addMonth());
            $userSubscription = UserSubscription::create([
                'user_id' => $user->id,
                'subscription_id' => $subscription->id,
                'status' => $trialing ? 'trialing' : 'active',
                'current_period_start' => $now,
                'current_period_end' => $periodEnd,
                'trial_ends_at' => $trialing ? $periodEnd : null,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Free subscription activated',
                'data' => $userSubscription->load('subscription'),
            ], 201);
        }

        $request->merge([
            'subscription_id' => $subscription->id,
            'payment_method' => $request->input('payment_method', 'stripe'),
        ]);

        return app(PaymentController::class)->checkout($request);
    }

    public function cancel(Request $request, Subscription $subscription): JsonResponse
    {
        $record = UserSubscription::where('user_id', $request->user()->id)
            ->where('subscription_id', $subscription->id)
            ->whereIn('status', ['active', 'trialing'])
            ->where(function ($query) {
                $query->whereNull('current_period_end')->orWhere('current_period_end', '>', now());
            })
            ->latest()
            ->first();

        if (!$record) {
            return response()->json(['success' => false, 'message' => 'Active subscription not found'], 404);
        }

        $record->update(['cancel_at_period_end' => true, 'cancelled_at' => now()]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription will be cancelled at the end of the current billing period',
            'data' => $record->fresh('subscription'),
        ]);
    }

    public function resume(Request $request, Subscription $subscription): JsonResponse
    {
        $record = UserSubscription::where('user_id', $request->user()->id)
            ->where('subscription_id', $subscription->id)
            ->whereIn('status', ['active', 'trialing'])
            ->where('cancel_at_period_end', true)
            ->where('current_period_end', '>', now())
            ->latest()
            ->first();

        if (!$record) {
            return response()->json(['success' => false, 'message' => 'A cancellable subscription was not found'], 404);
        }

        $record->update(['cancel_at_period_end' => false, 'cancelled_at' => null]);
        return response()->json(['success' => true, 'message' => 'Subscription cancellation reversed', 'data' => $record->fresh('subscription')]);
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
        if ($subscription->userSubscriptions()->whereIn('status', ['active', 'trialing'])->exists()) {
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