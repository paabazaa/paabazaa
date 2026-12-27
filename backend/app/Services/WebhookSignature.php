<?php

namespace App\Services;

/**
 * Verifies that a webhook really came from the payment provider. Pure functions, no framework needed.
 * An empty secret never verifies, so a missing config value cannot silently turn verification off.
 */
final class WebhookSignature
{
    /** Stripe: header "t=<unix>,v1=<hmac>[,v1=<hmac>]", signed payload is "<t>.<body>" (HMAC-SHA256). */
    public static function stripe(string $payload, ?string $header, string $secret, int $toleranceSeconds = 300, ?int $now = null): bool
    {
        if ($secret === '' || $header === null || $header === '') {
            return false;
        }

        $timestamp = null;
        $signatures = [];
        foreach (explode(',', $header) as $part) {
            $kv = explode('=', trim($part), 2);
            if (count($kv) !== 2) {
                continue;
            }
            if ($kv[0] === 't') {
                $timestamp = $kv[1];
            } elseif ($kv[0] === 'v1') {
                $signatures[] = $kv[1];
            }
        }

        if ($timestamp === null || !ctype_digit($timestamp) || $signatures === []) {
            return false;
        }
        if (abs(($now ?? time()) - (int) $timestamp) > $toleranceSeconds) {
            return false; // too old or too far in the future: replay protection
        }

        $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
        foreach ($signatures as $candidate) {
            if (hash_equals($expected, $candidate)) {
                return true;
            }
        }

        return false;
    }

    /** Paystack: header "x-paystack-signature" = HMAC-SHA512 of the raw body with the secret key. */
    public static function paystack(string $payload, ?string $signature, string $secret): bool
    {
        if ($secret === '' || $signature === null || $signature === '') {
            return false;
        }

        return hash_equals(hash_hmac('sha512', $payload, $secret), strtolower($signature));
    }
}
