<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Coupon;
use App\Models\UserSubscription;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class EnrollmentController extends Controller
{
    public function enroll(Request $request, Course $course): JsonResponse
    {
        $user = Auth::user();

        // Check if course is published
        if ($course->status !== 'published') {
            return response()->json([
                'success' => false,
                'message' => 'Course is not available for enrollment',
            ], 403);
        }

        // Check if already enrolled
        $existingEnrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->first();

        if ($existingEnrollment) {
            if ($existingEnrollment->status === 'active' && $existingEnrollment->hasAccess()) {
                return response()->json([
                    'success' => true,
                    'message' => 'Already enrolled in this course',
                    'data' => $existingEnrollment->load('course'),
                ]);
            } elseif ($existingEnrollment->status === 'completed' && $existingEnrollment->hasAccess()) {
                return response()->json([
                    'success' => false,
                    'message' => 'You have already completed this course',
                ], 422);
            }
        }

        // Free course
        if ($course->price_type === 'free' || $course->effective_price === 0) {
            $enrollment = $existingEnrollment;
            if ($enrollment) {
                $enrollment->update([
                    'status' => 'active',
                    'enrollment_type' => 'free',
                    'price_paid' => 0,
                    'expires_at' => null,
                    'enrolled_at' => now(),
                    'started_at' => now(),
                ]);
            } else {
                $enrollment = Enrollment::create([
                    'user_id' => $user->id,
                    'course_id' => $course->id,
                    'status' => 'active',
                    'enrollment_type' => 'free',
                    'price_paid' => 0,
                    'enrolled_at' => now(),
                    'started_at' => now(),
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Enrolled successfully',
                'data' => $enrollment->load('course'),
            ], 201);
        }

        // Paid course - requires payment
        $coupon = null;
        $discount = 0;
        $finalPrice = $course->effective_price;

        if ($request->filled('coupon_code')) {
            $coupon = Coupon::where('code', strtoupper(trim((string) $request->input('coupon_code'))))->first();
            if (!$coupon || !$coupon->isValid() || !$coupon->canApplyTo('course', $course->id)
                || !$coupon->canUserUse($user->id) || $finalPrice < (float) $coupon->minimum_amount) {
                return response()->json([
                    'success' => false,
                    'message' => 'Coupon is invalid, expired, exhausted, below its minimum purchase amount, or not applicable to this course.',
                ], 422);
            }

            $discount = $coupon->calculateDiscount($finalPrice);
            $finalPrice = max(0, $finalPrice - $discount);
        }

        // Check if user has active subscription that includes this course
        $activeSubscription = $user->activeSubscription;
        if ($activeSubscription && $activeSubscription->hasAccess()) {
            $enrollment = $existingEnrollment;
            $values = [
                'status' => 'active',
                'enrollment_type' => 'subscription',
                'price_paid' => 0,
                'user_subscription_id' => $activeSubscription->id,
                'expires_at' => $activeSubscription->current_period_end,
                'enrolled_at' => now(),
                'started_at' => now(),
            ];
            if ($enrollment) {
                $enrollment->update($values);
            } else {
                $enrollment = Enrollment::create(array_merge($values, [
                    'user_id' => $user->id,
                    'course_id' => $course->id,
                ]));
            }

            return response()->json([
                'success' => true,
                'message' => 'Enrolled via subscription',
                'data' => $enrollment->load('course'),
            ], 201);
        }

        // Return payment required info
        return response()->json([
            'success' => false,
            'message' => 'Payment required',
            'requires_payment' => true,
            'data' => [
                'course' => $course->only(['id', 'title', 'thumbnail', 'price', 'sale_price', 'effective_price']),
                'amount' => $finalPrice,
                'original_amount' => $course->effective_price,
                'discount' => $discount,
                'coupon' => $coupon ? $coupon->code : null,
                'currency' => $course->currency ?? 'USD',
            ],
        ], 402);
    }

    public function show(Course $course): JsonResponse
    {
        $enrollment = Enrollment::where('user_id', Auth::id())
            ->where('course_id', $course->id)
            ->with('course')
            ->first();

        if (!$enrollment || !$enrollment->hasAccess()) {
            return response()->json([
                'success' => false,
                'message' => 'Not enrolled in this course',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $enrollment,
        ]);
    }

    public function continueLearning(Course $course): JsonResponse
    {
        $enrollment = Enrollment::where('user_id', Auth::id())
            ->where('course_id', $course->id)
            ->where('status', 'active')
            ->first();

        if (!$enrollment || !$enrollment->hasAccess()) {
            return response()->json([
                'success' => false,
                'message' => 'Not enrolled in this course',
            ], 404);
        }

        // Get next lesson to watch
        $lastLessonId = $enrollment->last_lesson_id;
        $nextLesson = null;

        if ($lastLessonId) {
            $lastLesson = \App\Models\Lesson::find($lastLessonId);
            if ($lastLesson) {
                $nextLesson = \App\Models\Lesson::where('module_id', $lastLesson->module_id)
                    ->where('sort_order', '>', $lastLesson->sort_order)
                    ->where('is_published', true)
                    ->orderBy('sort_order')
                    ->first();
            }
        }

        if (!$nextLesson) {
            // Get first incomplete lesson
            $completedLessonIds = $enrollment->lessonProgress()
                ->where('is_completed', true)
                ->pluck('lesson_id');

            $nextLesson = \App\Models\Lesson::whereHas('module', function ($q) use ($course) {
                $q->where('course_id', $course->id)->where('is_published', true);
            })
            ->where('is_published', true)
            ->whereNotIn('id', $completedLessonIds)
            ->orderBy('sort_order')
            ->first();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'enrollment' => $enrollment,
                'next_lesson' => $nextLesson,
            ],
        ]);
    }
}