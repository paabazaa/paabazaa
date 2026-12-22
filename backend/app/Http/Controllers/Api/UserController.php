<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Certificate;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\LearningPathEnrollment;
use App\Models\Notification;
use App\Models\Payment;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\User;
use App\Models\UserSubscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class UserController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        return response()->json([
            'success' => true,
            'data' => [
                'profile' => $user->load('role', 'profile'),
                'stats' => [
                    'active_enrollments' => $user->enrollments()->where('status', 'active')->count(),
                    'completed_courses' => $user->enrollments()->where('status', 'completed')->count(),
                    'certificates' => $user->certificates()->count(),
                    'learning_paths' => $user->learningPathEnrollments()->count(),
                ],
                'recent_enrollments' => $user->enrollments()->with('course:id,title,slug,thumbnail')->latest()->limit(5)->get(),
                'recent_certificates' => $user->certificates()->with('course:id,title,slug')->latest()->limit(5)->get(),
            ],
        ]);
    }

    public function enrollments(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 50);
        $data = $request->user()->enrollments()->with('course:id,title,slug,thumbnail,level,status')
            ->latest('enrolled_at')->paginate($perPage);
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function certificates(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 50);
        $data = $request->user()->certificates()->with('course:id,title,slug,thumbnail')
            ->latest('issued_at')->paginate($perPage);
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function learningPaths(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 50);
        $data = $request->user()->learningPathEnrollments()
            ->with('learningPath:id,title,slug,short_description,thumbnail,status')
            ->latest('enrolled_at')->paginate($perPage);
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function payments(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 50);
        $data = Payment::where('user_id', $request->user()->id)
            ->select(['id', 'payment_reference', 'course_id', 'learning_path_id', 'subscription_id', 'type', 'amount', 'currency', 'gateway', 'status', 'paid_at', 'created_at'])
            ->with(['course:id,title,slug', 'learningPath:id,title,slug', 'subscription:id,name,slug'])
            ->latest()->paginate($perPage);
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function subscriptions(Request $request): JsonResponse
    {
        $data = $request->user()->subscriptions()->with('subscription')->latest()->get();
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function activity(Request $request): JsonResponse
    {
        $data = $request->user()->lessonProgress()
            ->with(['lesson:id,title,type', 'enrollment.course:id,title,slug'])
            ->latest('updated_at')->limit(30)->get();
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function stats(Request $request): JsonResponse
    {
        $user = $request->user();
        $profile = $user->profile;
        return response()->json([
            'success' => true,
            'data' => [
                'active_courses' => $user->enrollments()->where('status', 'active')->count(),
                'completed_courses' => $user->enrollments()->where('status', 'completed')->count(),
                'certificates_earned' => $user->certificates()->where('status', 'active')->count(),
                'learning_paths' => $user->learningPathEnrollments()->count(),
                'total_learning_hours' => $profile?->total_learning_hours ?? 0,
                'current_streak_days' => $profile?->current_streak_days ?? 0,
                'longest_streak_days' => $profile?->longest_streak_days ?? 0,
            ],
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->input('per_page', 20), 1), 50);
        $data = Notification::where('user_id', $request->user()->id)->latest()->paginate($perPage);
        return response()->json(['success' => true, 'data' => $data]);
    }

    public function markNotificationRead(Request $request, Notification $notification): JsonResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Notification not found'], 404);
        }

        $notification->markAsRead();
        return response()->json(['success' => true, 'message' => 'Notification marked as read']);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        Notification::where('user_id', $request->user()->id)
            ->whereNull('read_at')->update(['read_at' => now()]);
        return response()->json(['success' => true, 'message' => 'All notifications marked as read']);
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $query = User::with(['role', 'profile'])->latest();
        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(fn ($builder) => $builder->where('name', 'like', "%{$term}%")
                ->orWhere('email', 'like', "%{$term}%"));
        }
        if ($request->filled('role_id')) $query->where('role_id', $request->integer('role_id'));
        if ($request->has('is_active')) $query->where('is_active', $request->boolean('is_active'));

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
        return response()->json(['success' => true, 'data' => $query->paginate($perPage)]);
    }

    public function adminShow(User $user): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $user->load(['role', 'profile', 'enrollments.course:id,title,slug'])]);
    }

    public function adminUpdate(Request $request, User $user): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|email|max:255|unique:users,email,' . $user->id,
            'role_id' => 'sometimes|required|exists:roles,id',
            'is_active' => 'sometimes|boolean',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        if ($user->id === $request->user()->id && isset($data['role_id']) && $data['role_id'] !== $user->role_id) {
            return response()->json(['success' => false, 'message' => 'You cannot change your own administrator role'], 403);
        }
        if ($user->id === $request->user()->id && array_key_exists('is_active', $data) && !$data['is_active']) {
            return response()->json(['success' => false, 'message' => 'You cannot deactivate your own account'], 422);
        }

        $roleChanged = isset($data['role_id']) && (int) $data['role_id'] !== (int) $user->role_id;
        $newRoleIsAdmin = isset($data['role_id']) && Role::whereKey($data['role_id'])->where('name', 'admin')->exists();

        if ($user->isAdmin() && !$newRoleIsAdmin
            && User::whereHas('role', fn ($query) => $query->where('name', 'admin'))->count() <= 1) {
            return response()->json(['success' => false, 'message' => 'The last administrator cannot be demoted'], 422);
        }
        if ($user->isAdmin() && array_key_exists('is_active', $data) && !$data['is_active']
            && User::whereHas('role', fn ($query) => $query->where('name', 'admin'))->where('is_active', true)->count() <= 1) {
            return response()->json(['success' => false, 'message' => 'The last active administrator cannot be deactivated'], 422);
        }

        $emailChanged = isset($data['email']) && $data['email'] !== $user->email;
        if ($emailChanged) $user->email_verified_at = null;
        $user->fill($data);
        $user->save();
        if ($roleChanged || $emailChanged || (array_key_exists('is_active', $data) && !$data['is_active'])) {
            $user->tokens()->delete();
        }
        if ($emailChanged) $user->sendEmailVerificationNotification();

        return response()->json(['success' => true, 'message' => 'User updated', 'data' => $user->fresh(['role', 'profile'])]);
    }

    public function adminDestroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'You cannot delete your own administrator account'], 422);
        }
        if ($user->isAdmin() && User::whereHas('role', fn ($query) => $query->where('name', 'admin'))->count() <= 1) {
            return response()->json(['success' => false, 'message' => 'The last administrator account cannot be deleted'], 422);
        }

        // Revoke every personal access token before soft-deleting the account.
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['success' => true, 'message' => 'User deleted and active API tokens revoked']);
    }

    public function activate(User $user): JsonResponse
    {
        $user->update(['is_active' => true]);
        return response()->json(['success' => true, 'message' => 'User activated']);
    }

    public function deactivate(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'You cannot deactivate your own account'], 422);
        }
        if ($user->isAdmin() && User::whereHas('role', fn ($query) => $query->where('name', 'admin'))->where('is_active', true)->count() <= 1) {
            return response()->json(['success' => false, 'message' => 'The last active administrator cannot be deactivated'], 422);
        }

        $user->update(['is_active' => false]);
        $user->tokens()->delete();
        return response()->json(['success' => true, 'message' => 'User deactivated and active API tokens revoked']);
    }

    public function makeInstructor(User $user): JsonResponse
    {
        if ($user->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Administrator accounts cannot be changed to instructor by this action'], 422);
        }
        if (!$user->hasVerifiedEmail()) {
            return response()->json(['success' => false, 'message' => 'User must verify their email before becoming an instructor'], 422);
        }

        $role = Role::where('name', 'instructor')->firstOrFail();
        $user->update(['role_id' => $role->id]);
        $user->tokens()->delete();
        return response()->json(['success' => true, 'message' => 'User promoted to instructor. They must sign in again.']);
    }

    public function revokeInstructor(User $user): JsonResponse
    {
        if (!$user->isInstructor()) {
            return response()->json(['success' => false, 'message' => 'User is not an instructor'], 422);
        }
        $role = Role::where('name', 'student')->firstOrFail();
        $user->update(['role_id' => $role->id]);
        $user->tokens()->delete();
        return response()->json(['success' => true, 'message' => 'Instructor access revoked and active API tokens revoked']);
    }

    public function platformAnalytics(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'users' => User::count(),
                'active_users' => User::where('is_active', true)->count(),
                'instructors' => User::whereHas('role', fn ($query) => $query->where('name', 'instructor'))->count(),
                'courses' => Course::count(),
                'published_courses' => Course::where('status', 'published')->count(),
                'enrollments' => Enrollment::count(),
                'completed_enrollments' => Enrollment::where('status', 'completed')->count(),
                'certificates' => Certificate::count(),
                'payments_completed' => Payment::where('status', 'completed')->count(),
            ],
        ]);
    }

    public function userAnalytics(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'total' => User::count(),
                'active' => User::where('is_active', true)->count(),
                'verified' => User::whereNotNull('email_verified_at')->count(),
                'new_last_30_days' => User::where('created_at', '>=', now()->subDays(30))->count(),
            ],
        ]);
    }

    public function courseAnalytics(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'total' => Course::count(),
                'published' => Course::where('status', 'published')->count(),
                'draft' => Course::where('status', 'draft')->count(),
                'pending_review' => Course::where('status', 'pending_review')->count(),
                'archived' => Course::where('status', 'archived')->count(),
                'enrollments' => Enrollment::count(),
            ],
        ]);
    }

    public function revenueAnalytics(): JsonResponse
    {
        $data = Payment::where('status', 'completed')
            ->select('currency', DB::raw('SUM(amount) as total'))
            ->groupBy('currency')->get();

        return response()->json(['success' => true, 'data' => $data]);
    }

    public function getSettings(): JsonResponse
    {
        $defaults = [
            'platform_name' => config('app.name'),
            'support_email' => config('mail.from.address'),
            'default_currency' => 'USD',
            'registration_enabled' => true,
        ];
        return response()->json(['success' => true, 'data' => Cache::get('platform_settings', $defaults)]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'platform_name' => 'sometimes|required|string|max:100',
            'support_email' => 'sometimes|nullable|email|max:255',
            'default_currency' => 'sometimes|required|string|size:3',
            'registration_enabled' => 'sometimes|boolean',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $settings = array_merge(Cache::get('platform_settings', [
            'platform_name' => config('app.name'),
            'support_email' => config('mail.from.address'),
            'default_currency' => 'USD',
            'registration_enabled' => true,
        ]), $validator->validated());
        Cache::forever('platform_settings', $settings);

        return response()->json(['success' => true, 'message' => 'Platform settings updated', 'data' => $settings]);
    }
}
