<?php

namespace App\Services;

/** Time-based one-time passwords (RFC 6238, HMAC-SHA1, 6 digits, 30 s), as used by Google Authenticator and similar apps. */
final class Totp
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public static function generateSecret(int $bytes = 20): string
    {
        return self::base32Encode(random_bytes($bytes));
    }

    public static function base32Encode(string $data): string
    {
        $bits = '';
        foreach (str_split($data) as $c) {
            $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT);
        }
        $out = '';
        foreach (str_split($bits, 5) as $chunk) {
            $out .= self::ALPHABET[bindec(str_pad($chunk, 5, '0', STR_PAD_RIGHT))];
        }

        return $out;
    }

    public static function base32Decode(string $text): string
    {
        $text = strtoupper(rtrim(str_replace(' ', '', $text), '='));
        $bits = '';
        foreach (str_split($text) as $c) {
            $pos = strpos(self::ALPHABET, $c);
            if ($pos === false) {
                return '';
            }
            $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
        }
        $out = '';
        foreach (str_split($bits, 8) as $byte) {
            if (strlen($byte) === 8) {
                $out .= chr(bindec($byte));
            }
        }

        return $out;
    }

    public static function codeForStep(string $secretBase32, int $step, int $digits = 6, string $algo = 'sha1'): string
    {
        $key = self::base32Decode($secretBase32);
        $hash = hash_hmac($algo, pack('J', $step), $key, true);
        $offset = ord($hash[strlen($hash) - 1]) & 0x0F;
        $value = ((ord($hash[$offset]) & 0x7F) << 24) | (ord($hash[$offset + 1]) << 16) | (ord($hash[$offset + 2]) << 8) | ord($hash[$offset + 3]);

        return str_pad((string) ($value % (10 ** $digits)), $digits, '0', STR_PAD_LEFT);
    }

    /**
     * Returns the matching time step, or null. A step at or before $lastUsedStep is refused so a code cannot be used twice.
     */
    public static function verify(string $secretBase32, string $code, ?int $now = null, int $window = 1, ?int $lastUsedStep = null): ?int
    {
        $code = preg_replace('/\s+/', '', $code) ?? '';
        if (!preg_match('/^\d{6}$/', $code) || $secretBase32 === '') {
            return null;
        }
        $current = intdiv($now ?? time(), 30);
        for ($i = -$window; $i <= $window; $i++) {
            $step = $current + $i;
            if (hash_equals(self::codeForStep($secretBase32, $step), $code)) {
                return ($lastUsedStep !== null && $step <= $lastUsedStep) ? null : $step;
            }
        }

        return null;
    }

    public static function uri(string $secret, string $account, string $issuer): string
    {
        return 'otpauth://totp/' . rawurlencode($issuer . ':' . $account)
            . '?secret=' . $secret . '&issuer=' . rawurlencode($issuer) . '&algorithm=SHA1&digits=6&period=30';
    }
}
