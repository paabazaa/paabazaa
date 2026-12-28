<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use App\Services\ProfilePhotos;
use Carbon\Carbon;
use App\Models\Course;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => ['required', 'confirmed', Password::defaults()],
            // The photo printed on the person's ID card. Real photos only (no SVG), a sensible size.
            'date_of_birth' => 'required|date|before:today|after:1900-01-01',
            'guardian_email' => 'nullable|email|max:255',
            'guardian_consent' => 'nullable|boolean',
            'photo' => 'required|file|image|mimes:jpeg,png,jpg,webp|max:2048|dimensions:min_width=200,min_height=200,max_width=4000,max_height=4000',
        ], [
            'photo.required' => 'Please upload a clear photo of yourself. It is shown on your ID card.',
            'photo.dimensions' => 'Your photo must be at least 200x200 pixels and no larger than 4000x4000.',
            'photo.max' => 'Your photo must be 2 MB or smaller.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Age rules. We ask for a date of birth; we do not verify it.
        $age = Carbon::parse($request->date_of_birth)->age;
        $minAge = (int) config('platform.min_age');
        $consentAge = (int) config('platform.guardian_consent_age');
        if ($age < $minAge) {
            return response()->json([
                'success' => false,
                'message' => "You must be at least {$minAge} years old to create an account.",
                'errors' => ['date_of_birth' => ["You must be at least {$minAge} years old to create an account."]],
            ], 422);
        }
        $needsGuardian = $age < $consentAge;
        if ($needsGuardian) {
            $guardianErrors = [];
            if (!$request->filled('guardian_email')) {
                $guardianErrors['guardian_email'] = ['Enter a parent or guardian email address.'];
            } elseif (strtolower($request->guardian_email) === strtolower($request->email)) {
                $guardianErrors['guardian_email'] = ['The parent or guardian email must be different from your own.'];
            }
            if (!$request->boolean('guardian_consent')) {
                $guardianErrors['guardian_consent'] = ['Please confirm that your parent or guardian agrees.'];
            }
            if ($guardianErrors) {
                return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $guardianErrors], 422);
            }
        }

        $studentRole = Role::where('name', 'student')->first();

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role_id' => $studentRole?->id,
            'is_active' => true,
        ]);

        // Create user profile, keeping the registration photo (used on the ID card)
        try {
            $photoPath = ProfilePhotos::store($request->file('photo'));
        } catch (\InvalidArgumentException $e) {
            $user->forceDelete();
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => ['photo' => [$e->getMessage()]]], 422);
        }
        try {
            $user->profile()->create([
                'avatar' => $photoPath,
                'date_of_birth' => $request->date_of_birth,
                'guardian_email' => $needsGuardian ? $request->guardian_email : null,
                'guardian_consent_at' => $needsGuardian ? now() : null,
                'timezone' => $request->timezone ?? 'UTC',
                'language' => $request->language ?? 'en',
            ]);
        } catch (\Throwable $e) {
            ProfilePhotos::delete($photoPath);
            $user->forceDelete();
            throw $e;
        }

        try {
            $user->sendEmailVerificationNotification();
        } catch (\Throwable $e) {
            report($e); // a mail problem must not block registration; the person can ask for a new link
        }
        if ($needsGuardian) {
            try {
                // A notice only: we cannot confirm that the guardian read it or agrees.
                Mail::raw(
                    config('app.name') . " notice\n\n{$user->name} (aged under {$consentAge}) has created an account on " . config('app.name')
                    . " and named you as their parent or guardian. If you did not expect this or do not agree, reply to this email or use the contact form on our website and we will delete the account.\n\nSee our privacy policy: "
                    . rtrim((string) config('app.frontend_url'), '/') . '/privacy',
                    fn ($m) => $m->to($request->guardian_email)->subject('Your child created a ' . config('app.name') . ' account')
                );
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $token = $user->createToken('auth-token', ['*'], now()->addDay())->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Registration successful',
            'data' => [
                'user' => $user->refresh()->load('role', 'profile'),
                'token' => $token,
                'token_type' => 'Bearer',
            ],
        ], 201);
    }

    /** Used to spend the same time on unknown emails as on real ones, so response time does not reveal which emails exist. */
    private const DUMMY_HASH = '$2y$12$VkJTefXe6TXb2MJ5/W2rv.8EAWyLfAh4a/JXGybZIbXCEAr3bn5Ui';

    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|string|email|max:255',
            'password' => 'required|string|max:1024',
            'remember' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Look the user up directly (no session): this API is token based.
        $user = User::where('email', strtolower($request->email))->first();
        $passwordOk = Hash::check($request->password, $user?->password ?? self::DUMMY_HASH);

        if (!$user || !$passwordOk) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid credentials',
            ], 401);
        }

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Account is deactivated',
            ], 403);
        }

        if (!$user->hasVerifiedEmail()) {
            return response()->json([
                'success' => false,
                'message' => 'Please verify your email address',
                'requires_verification' => true,
            ], 403);
        }

        // Administrators need a second step. The password alone only gets a limited token.
        if ($user->isAdmin()) {
            $user->tokens()->where('name', '!=', \App\Http\Middleware\AdminMfa::TOKEN_NAME)->delete();
            if ($user->two_factor_confirmed_at) {
                $token = $user->createToken('mfa-pending', ['mfa:verify'], now()->addMinutes(10))->plainTextToken;

                return response()->json([
                    'success' => true,
                    'message' => 'Enter the code from your authenticator app',
                    'data' => ['mfa_required' => true, 'mfa_token' => $token],
                ]);
            }
            $token = $user->createToken('mfa-setup', ['mfa:setup'], now()->addMinutes(30))->plainTextToken;

            return response()->json([
                'success' => true,
                'message' => 'Set up two-step verification to continue',
                'data' => ['mfa_setup_required' => true, 'mfa_token' => $token],
            ]);
        }

        // Without "remember me", sign out every other device and keep the token short-lived.
        if (!$request->boolean('remember')) {
            $user->tokens()->delete();
        }
        $token = $user->createToken('auth-token', ['*'], now()->addDays($request->boolean('remember') ? 30 : 1))->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login successful',
            'data' => [
                'user' => $user->load('role', 'profile'),
                'token' => $token,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully',
        ]);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out from all devices',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'user' => $request->user()->load('role', 'profile'),
            ],
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|string|email|max:255|unique:users,email,' . $request->user()->id,
            'timezone' => 'sometimes|string|max:50',
            'language' => 'sometimes|string|max:10',
            'headline' => 'sometimes|string|max:255',
            'bio' => 'sometimes|string',
            'website' => 'sometimes|url|max:255',
            'linkedin' => 'sometimes|string|max:255',
            'twitter' => 'sometimes|string|max:255',
            'github' => 'sometimes|string|max:255',
            'location' => 'sometimes|string|max:255',
            'date_of_birth' => 'sometimes|date|before:today',
            'skills' => 'sometimes|array',
            'interests' => 'sometimes|array',
            'learning_goals' => 'sometimes|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();
        $user->fill($request->only(['name', 'email']));
        $emailChanged = $user->isDirty('email');
        if ($emailChanged) {
            $user->email_verified_at = null; // the new address must be proven too
        }
        $user->save();
        if ($emailChanged) {
            $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
            try {
                $user->sendEmailVerificationNotification();
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $profile = $user->profile;
        if (!$profile) {
            $profile = $user->profile()->create([]);
        }
        $profile->fill($request->only([
            'timezone', 'language', 'headline', 'bio', 'website',
            'linkedin', 'twitter', 'github', 'location', 'date_of_birth',
            'skills', 'interests', 'learning_goals'
        ]));
        $profile->save();

        return response()->json([
            'success' => true,
            'message' => 'Profile updated successfully',
            'data' => [
                'user' => $user->load('role', 'profile'),
            ],
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'current_password' => 'required|string',
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();

        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Current password is incorrect',
            ], 422);
        }

        $user->password = Hash::make($request->password);
        $user->save();

        // Revoke all tokens except current
        $user->tokens()->where('id', '!=', $request->user()->currentAccessToken()->id)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Password updated successfully',
        ]);
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'avatar' => 'required|file|image|mimes:jpeg,png,jpg,webp|max:2048',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();
        $profile = $user->profile;

        if (!$profile) {
            $profile = $user->profile()->create([]);
        }

        try {
            $path = ProfilePhotos::store($request->file('avatar'));
        } catch (\InvalidArgumentException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => ['avatar' => [$e->getMessage()]]], 422);
        }
        ProfilePhotos::delete($profile->avatar);
        $profile->avatar = $path;
        $profile->save();

        return response()->json([
            'success' => true,
            'message' => 'Avatar uploaded successfully',
            'data' => [
                'avatar_url' => $profile->fresh()->avatar_url,
            ],
        ]);
    }

    /**
     * Right to erasure. Needs the current password and the word DELETE. The account is anonymised in the
     * database (see erase_user() in the privacy migration): grades, certificates, reviews and payment records
     * keep their links but no longer identify the person.
     */
    public function deleteAccount(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'password' => 'required|string',
            'confirmation' => 'required|in:DELETE',
        ], ['confirmation.in' => 'Type DELETE in capital letters to confirm.']);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $user = $request->user();
        if (!Hash::check((string) $request->password, $user->password)) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => ['password' => ['The password is incorrect.']]], 422);
        }
        if ($user->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Administrator accounts cannot be deleted here. Ask another administrator.'], 403);
        }
        if ($user->isInstructor() && Course::where('instructor_id', $user->id)->whereIn('status', ['published', 'pending_review'])->exists()) {
            return response()->json(['success' => false, 'message' => 'You still have published courses. Unpublish or archive them first, or contact us to hand them over.'], 409);
        }
        if (DB::getDriverName() !== 'pgsql') {
            return response()->json(['success' => false, 'message' => 'Account deletion is not available on this database.'], 501);
        }

        $email = $user->email;
        try {
            $photo = DB::transaction(fn () => DB::selectOne('select public.erase_user(?) as photo', [$user->id])->photo);
        } catch (\Illuminate\Database\QueryException $e) {
            report($e);
            return response()->json(['success' => false, 'message' => 'We could not delete the account. Please contact us.'], 500);
        }
        ProfilePhotos::delete($photo);

        try {
            Mail::raw('Your ' . config('app.name') . ' account has been deleted and your personal details removed. Certificates already issued stay verifiable. If this was not you, contact us straight away.',
                fn ($m) => $m->to($email)->subject('Your ' . config('app.name') . ' account was deleted'));
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['success' => true, 'message' => 'Your account has been deleted.']);
    }

    public function sendVerificationEmail(Request $request): JsonResponse
    {
        $request->user()->sendEmailVerificationNotification();

        return response()->json([
            'success' => true,
            'message' => 'Verification email sent',
        ]);
    }

    /**
     * Opened from the link in the email (no login). The route is "signed" (Laravel checks the signature and expiry)
     * and the hash must match this user's email, so only the person who received the email can verify it.
     */
    public function verifyEmail(Request $request, string $id, string $hash): \Illuminate\Http\RedirectResponse
    {
        $front = rtrim((string) config('app.frontend_url'), '/');
        $user = User::find($id);

        if (!$user || !hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return redirect($front . '/login?verified=0');
        }

        if (!$user->hasVerifiedEmail() && $user->markEmailAsVerified()) {
            event(new \Illuminate\Auth\Events\Verified($user));
        }

        return redirect($front . '/login?verified=1');
    }

    /** For people who are not signed in and need a new verification email. Always answers the same, so it cannot be used to find out which emails exist. */
    public function resendVerification(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|string|email|max:255']);
        $user = User::where('email', strtolower($request->email))->first();
        if ($user && !$user->hasVerifiedEmail()) {
            try {
                $user->sendEmailVerificationNotification();
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['success' => true, 'message' => 'If that address needs verifying, we sent a new link.']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|string|email|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Same answer whether or not the address has an account, so this cannot be used to discover who is registered.
        try {
            \Password::sendResetLink($request->only('email'));
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['success' => true, 'message' => 'If that email has an account, a reset link is on its way.']);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'token' => 'required|string',
            'email' => 'required|string|email',
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $status = \Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function ($user, $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                ])->setRememberToken(\Str::random(60));
                $user->save();
                $user->tokens()->delete();
            }
        );

        return $status === \Password::PASSWORD_RESET
            ? response()->json(['success' => true, 'message' => 'Password reset successfully'])
            : response()->json(['success' => false, 'message' => 'Invalid or expired token'], 422);
    }
}