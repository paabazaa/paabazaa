<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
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
            'timezone' => 'sometimes|nullable|timezone',
            'language' => 'sometimes|nullable|string|max:10',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $studentRole = Role::where('name', 'student')->first();

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role_id' => $studentRole?->id,
            'is_active' => true,
        ]);

        // Create user profile
        $user->profile()->create([
            'timezone' => $request->timezone ?? 'UTC',
            'language' => $request->language ?? 'en',
        ]);

        $user->sendEmailVerificationNotification();

        return response()->json([
            'success' => true,
            'message' => 'Registration successful. Please verify your email before signing in.',
            'requires_verification' => true,
            'data' => [
                'user' => $user->load('role', 'profile'),
            ],
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|string|email',
            'password' => 'required|string',
            'remember' => 'sometimes|boolean',
            'otp' => 'sometimes|string|digits:6',
            'recovery_code' => 'sometimes|string|max:64',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if (!Auth::attempt($request->only('email', 'password'), $request->boolean('remember'))) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid credentials',
            ], 401);
        }

        $user = Auth::user();

        if (!$user->is_active) {
            Auth::logout();
            return response()->json([
                'success' => false,
                'message' => 'Account is deactivated',
            ], 403);
        }

        if ($user->isAdmin() && $user->admin_mfa_enabled) {
            $otp = (string) $request->input('otp', '');
            $recoveryCode = (string) $request->input('recovery_code', '');
            $mfaValid = $otp !== ''
                ? $this->consumeTotp($user, $otp)
                : ($recoveryCode !== '' && $this->consumeRecoveryCode($user, $recoveryCode));

            if (!$mfaValid) {
                Auth::logout();
                return response()->json([
                    'success' => false,
                    'message' => 'Administrator authenticator code is required or invalid',
                    'requires_mfa' => true,
                ], 403);
            }
        }

        if (!$user->hasVerifiedEmail()) {
            Auth::logout();
            return response()->json([
                'success' => false,
                'message' => 'Please verify your email address',
                'requires_verification' => true,
            ], 403);
        }

        // Regenerate any stateful session ID after successful credential + MFA verification.
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        // Revoke old tokens if not remember me
        if (!$request->boolean('remember')) {
            $user->tokens()->delete();
        }

        $adminSetupRequired = $user->isAdmin() && !$user->admin_mfa_enabled;
        $abilities = $adminSetupRequired
            ? ['mfa:setup']
            : ($user->isAdmin() ? ['admin:access'] : ['*']);

        $token = $user->createToken('auth-token', $abilities)->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => $adminSetupRequired
                ? 'Administrator MFA setup is required before accessing administrator features.'
                : 'Login successful',
            'requires_mfa_setup' => $adminSetupRequired,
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

        if ($request->hasSession()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully',
        ]);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        if ($request->hasSession()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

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
            'bio' => 'sometimes|string|max:5000',
            'website' => 'sometimes|url|max:255',
            'linkedin' => 'sometimes|string|max:255',
            'twitter' => 'sometimes|string|max:255',
            'github' => 'sometimes|string|max:255',
            'location' => 'sometimes|string|max:255',
            'date_of_birth' => 'sometimes|date|before:today',
            'skills' => 'sometimes|array|max:100',
            'skills.*' => 'string|max:100',
            'interests' => 'sometimes|array|max:100',
            'interests.*' => 'string|max:100',
            'learning_goals' => 'sometimes|array|max:50',
            'learning_goals.*' => 'string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();
        $emailChanged = $request->has('email') && $request->input('email') !== $user->email;
        $user->fill($request->only(['name', 'email']));
        if ($emailChanged) {
            $user->email_verified_at = null;
        }
        $user->save();
        if ($emailChanged) {
            $user->tokens()->delete();
            $user->sendEmailVerificationNotification();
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
            'avatar' => 'required|image|mimes:jpeg,png,jpg,gif|max:2048',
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

        // Delete old avatar if exists
        if ($profile->avatar) {
            \Storage::disk('public')->delete($profile->avatar);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $profile->avatar = $path;
        $profile->save();

        return response()->json([
            'success' => true,
            'message' => 'Avatar uploaded successfully',
            'data' => [
                'avatar_url' => \Storage::url($path),
            ],
        ]);
    }

    public function sendVerificationEmail(Request $request): JsonResponse
    {
        $request->user()->sendEmailVerificationNotification();

        return response()->json([
            'success' => true,
            'message' => 'Verification email sent',
        ]);
    }

    public function verifyEmail(Request $request, string $id, string $hash): JsonResponse
    {
        $user = User::find($id);

        if (!$user || !hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return response()->json(['success' => false, 'message' => 'Invalid verification link'], 403);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'success' => true,
                'message' => 'Email already verified',
            ]);
        }

        if ($user->markEmailAsVerified()) {
            event(new \Illuminate\Auth\Events\Verified($user));
        }

        return response()->json([
            'success' => true,
            'message' => 'Email verified successfully',
            'data' => [
                'user' => $user->load('role', 'profile'),
            ],
        ]);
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

        $status = \Password::sendResetLink(
            $request->only('email')
        );

        if (in_array($status, [\Password::RESET_LINK_SENT, \Password::INVALID_USER], true)) {
            return response()->json([
                'success' => true,
                'message' => 'If the account exists, password reset instructions will be sent to its email address.',
            ]);
        }

        return response()->json(['success' => false, 'message' => 'Unable to process the password reset request'], 500);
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

    public function setupAdminMfa(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        if ($user->admin_mfa_enabled) {
            $validator = Validator::make($request->all(), ['current_otp' => 'required|digits:6']);
            if ($validator->fails() || !$this->consumeTotp($user, (string) $request->input('current_otp'))) {
                return response()->json(['success' => false, 'message' => 'Current authenticator code is required to rotate MFA'], 422);
            }

            // An authenticated rotation deliberately replaces the old secret and recovery codes.
            $secret = $this->base32Encode(random_bytes(20));
            $user->admin_mfa_secret = $secret;
            $user->admin_mfa_last_used_counter = null;
            $user->admin_mfa_recovery_codes = null;
            $user->admin_mfa_enabled = false;
            $user->save();
        } elseif ($user->admin_mfa_secret) {
            // Keep an unconfirmed setup secret stable across page refreshes/retries.
            $secret = $user->admin_mfa_secret;
        } else {
            $secret = $this->base32Encode(random_bytes(20));
            $user->admin_mfa_secret = $secret;
            $user->admin_mfa_last_used_counter = null;
            $user->admin_mfa_recovery_codes = null;
            $user->admin_mfa_enabled = false;
            $user->save();
        }

        $label = rawurlencode(config('app.name', 'Learning Platform') . ':' . $user->email);
        $issuer = rawurlencode(config('app.name', 'Learning Platform'));

        return response()->json([
            'success' => true,
            'message' => 'Scan the authenticator URI and confirm with a current code. This secret is shown only during setup.',
            'data' => [
                'secret' => $secret,
                'otpauth_uri' => "otpauth://totp/{$label}?secret={$secret}&issuer={$issuer}&algorithm=SHA1&digits=6&period=30",
            ],
        ]);
    }

    public function confirmAdminMfa(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), ['otp' => 'required|digits:6']);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'A six-digit authenticator code is required'], 422);
        }

        $user = $request->user();
        if (!$user->isAdmin() || !$user->admin_mfa_secret || !$this->consumeTotp($user, (string) $request->otp)) {
            return response()->json(['success' => false, 'message' => 'Invalid MFA setup code'], 422);
        }

        $recoveryCodes = collect(range(1, 8))
            ->map(fn () => strtoupper(bin2hex(random_bytes(6))))
            ->all();

        $user->admin_mfa_recovery_codes = array_map(
            fn (string $code) => Hash::make($code),
            $recoveryCodes
        );
        $user->admin_mfa_enabled = true;
        $user->save();

        $token = $user->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->forceFill(['abilities' => ['admin:access']])->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Administrator MFA enabled. Store these one-time recovery codes securely; they will not be shown again.',
            'data' => ['recovery_codes' => $recoveryCodes],
        ]);
    }

    private function consumeRecoveryCode(User $user, string $code): bool
    {
        $normalized = strtoupper(preg_replace('/[^A-F0-9]/i', '', $code) ?? '');
        if (!preg_match('/^[A-F0-9]{12}$/', $normalized)) {
            return false;
        }

        return DB::transaction(function () use ($user, $normalized) {
            $lockedUser = User::whereKey($user->id)->lockForUpdate()->first();
            if (!$lockedUser || !$lockedUser->admin_mfa_enabled) {
                return false;
            }

            $codes = $lockedUser->admin_mfa_recovery_codes ?? [];
            foreach ($codes as $index => $hash) {
                if (Hash::check($normalized, $hash)) {
                    unset($codes[$index]);
                    $lockedUser->admin_mfa_recovery_codes = array_values($codes);
                    $lockedUser->save();
                    $user->admin_mfa_recovery_codes = array_values($codes);
                    return true;
                }
            }

            return false;
        });
    }

    private function consumeTotp(User $user, string $code): bool
    {
        if (!preg_match('/^\\d{6}$/', $code)) return false;

        return DB::transaction(function () use ($user, $code) {
            $lockedUser = User::whereKey($user->id)->lockForUpdate()->first();
            if (!$lockedUser || !$lockedUser->admin_mfa_secret) return false;

            $counter = $this->matchingTotpCounter($lockedUser->admin_mfa_secret, $code);
            $lastCounter = $lockedUser->admin_mfa_last_used_counter;

            if ($counter === null || ($lastCounter !== null && $counter <= (int) $lastCounter)) {
                return false;
            }

            $lockedUser->admin_mfa_last_used_counter = $counter;
            $lockedUser->save();
            $user->admin_mfa_last_used_counter = $counter;

            return true;
        });
    }

    private function matchingTotpCounter(string $base32Secret, string $code): ?int
    {
        $secret = $this->base32Decode($base32Secret);
        if ($secret === '') return null;

        $counter = (int) floor(time() / 30);
        for ($offset = -1; $offset <= 1; $offset++) {
            $value = $counter + $offset;
            if ($value < 0) continue;

            $binaryCounter = pack('N2', ($value >> 32) & 0xffffffff, $value & 0xffffffff);
            $hash = hash_hmac('sha1', $binaryCounter, $secret, true);
            $index = ord($hash[19]) & 0x0f;
            $number = ((ord($hash[$index]) & 0x7f) << 24)
                | ((ord($hash[$index + 1]) & 0xff) << 16)
                | ((ord($hash[$index + 2]) & 0xff) << 8)
                | (ord($hash[$index + 3]) & 0xff);

            if (hash_equals(str_pad((string) ($number % 1000000), 6, '0', STR_PAD_LEFT), $code)) {
                return $value;
            }
        }

        return null;
    }

    private function base32Encode(string $data): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $bits = '';
        foreach (str_split($data) as $character) {
            $bits .= str_pad(decbin(ord($character)), 8, '0', STR_PAD_LEFT);
        }
        $encoded = '';
        foreach (str_split($bits, 5) as $chunk) {
            if (strlen($chunk) === 5) $encoded .= $alphabet[bindec($chunk)];
        }
        return $encoded;
    }

    private function base32Decode(string $encoded): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $encoded = strtoupper(rtrim($encoded, '='));
        $bits = '';
        foreach (str_split($encoded) as $character) {
            $position = strpos($alphabet, $character);
            if ($position === false) return '';
            $bits .= str_pad(decbin($position), 5, '0', STR_PAD_LEFT);
        }
        $decoded = '';
        foreach (str_split($bits, 8) as $chunk) {
            if (strlen($chunk) === 8) $decoded .= chr(bindec($chunk));
        }
        return $decoded;
    }

}