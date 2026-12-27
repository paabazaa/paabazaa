<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\AdminMfa;
use App\Models\User;
use App\Services\Totp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/** Two-step sign-in with an authenticator app, required for administrators. */
class MfaController extends Controller
{
    public const FULL_TOKEN_HOURS = 12;

    /** Step 1 (first time only): create a secret and show it to the administrator. */
    public function setup(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() || !$user->currentAccessToken()->can('mfa:setup')) {
            return $this->deny();
        }
        if ($user->two_factor_confirmed_at) {
            return response()->json(['success' => false, 'message' => 'Two-step verification is already set up.'], 409);
        }

        $secret = Totp::generateSecret();
        $user->forceFill([
            'two_factor_secret' => Crypt::encryptString($secret),
            'two_factor_confirmed_at' => null,
            'two_factor_last_step' => null,
        ])->save();

        return response()->json(['success' => true, 'data' => [
            'secret' => $secret,
            'otpauth_uri' => Totp::uri($secret, $user->email, config('app.name', 'LearnHub')),
        ]]);
    }

    /** Step 2: prove the app works by typing a code. Returns recovery codes (shown once) and a full token. */
    public function confirm(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() || !$user->currentAccessToken()->can('mfa:setup')) {
            return $this->deny();
        }
        $validator = Validator::make($request->all(), ['code' => 'required|string|max:12']);
        if ($validator->fails() || !$user->two_factor_secret || $user->two_factor_confirmed_at) {
            return response()->json(['success' => false, 'message' => 'Invalid code.'], 422);
        }

        $step = Totp::verify(Crypt::decryptString($user->two_factor_secret), (string) $request->code);
        if ($step === null) {
            return response()->json(['success' => false, 'message' => 'Invalid code.'], 422);
        }

        $plain = [];
        $hashed = [];
        for ($i = 0; $i < 8; $i++) {
            $code = strtolower(Str::random(5) . '-' . Str::random(5));
            $plain[] = $code;
            $hashed[] = hash('sha256', $code);
        }
        $user->forceFill([
            'two_factor_confirmed_at' => now(),
            'two_factor_last_step' => $step,
            'two_factor_recovery_codes' => Crypt::encryptString(json_encode($hashed)),
        ])->save();

        return $this->fullAccess($user, ['recovery_codes' => $plain]);
    }

    /** Sign-in step 2: the administrator enters the code from the app (or one recovery code). */
    public function verify(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() || !$user->currentAccessToken()->can('mfa:verify') || !$user->two_factor_confirmed_at) {
            return $this->deny();
        }
        $validator = Validator::make($request->all(), ['code' => 'required_without:recovery_code|nullable|string|max:12', 'recovery_code' => 'nullable|string|max:20']);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Invalid code.'], 422);
        }

        $ok = false;
        if ($request->filled('code')) {
            $step = Totp::verify(Crypt::decryptString($user->two_factor_secret), (string) $request->code, null, 1, $user->two_factor_last_step);
            if ($step !== null) {
                // Atomic: only the first request that uses this time step wins, so a code cannot be replayed.
                $ok = User::whereKey($user->id)
                    ->where(fn ($q) => $q->whereNull('two_factor_last_step')->orWhere('two_factor_last_step', '<', $step))
                    ->update(['two_factor_last_step' => $step]) === 1;
            }
        } elseif ($request->filled('recovery_code')) {
            $hash = hash('sha256', strtolower(trim((string) $request->recovery_code)));
            $codes = json_decode(Crypt::decryptString($user->two_factor_recovery_codes ?? Crypt::encryptString('[]')), true) ?: [];
            $index = array_search($hash, $codes, true);
            if ($index !== false) {
                unset($codes[$index]);
                $user->forceFill(['two_factor_recovery_codes' => Crypt::encryptString(json_encode(array_values($codes)))])->save();
                $ok = true;
            }
        }

        if (!$ok) {
            return response()->json(['success' => false, 'message' => 'Invalid code.'], 422);
        }

        return $this->fullAccess($user);
    }

    private function fullAccess(User $user, array $extra = []): JsonResponse
    {
        $user->currentAccessToken()->delete();
        $token = $user->createToken(AdminMfa::TOKEN_NAME, ['*'], now()->addHours(self::FULL_TOKEN_HOURS))->plainTextToken;

        return response()->json(['success' => true, 'data' => $extra + [
            'user' => $user->load('role', 'profile'),
            'token' => $token,
            'token_type' => 'Bearer',
        ]]);
    }

    private function deny(): JsonResponse
    {
        return response()->json(['success' => false, 'message' => 'Not allowed.'], 403);
    }
}
