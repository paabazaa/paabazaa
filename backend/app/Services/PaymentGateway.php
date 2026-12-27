<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\Http;

class GatewayNotConfigured extends \RuntimeException
{
}

/**
 * Talks to Stripe and Paystack from the server, using the secret keys that only the server has.
 * Payment is confirmed only from what the provider itself reports (never from anything the browser sends).
 */
class PaymentGateway
{
    public static function minorUnits(float|string $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    private function secret(string $gateway): string
    {
        $key = (string) config("services.$gateway.secret");
        if ($key === '') {
            throw new GatewayNotConfigured("The $gateway payment gateway is not configured.");
        }

        return $key;
    }

    /** @return array{payment_intent: string, id: string} */
    public function createStripeIntent(Payment $payment, User $user): array
    {
        $response = Http::withToken($this->secret('stripe'))
            ->withHeaders(['Idempotency-Key' => $payment->payment_reference])
            ->asForm()->timeout(20)
            ->post('https://api.stripe.com/v1/payment_intents', [
                'amount' => self::minorUnits($payment->amount),
                'currency' => strtolower($payment->currency),
                'metadata[payment_reference]' => $payment->payment_reference,
                'receipt_email' => $user->email,
                'automatic_payment_methods[enabled]' => 'true',
            ])->throw();

        return ['payment_intent' => $response->json('client_secret'), 'id' => $response->json('id')];
    }

    /** @return array{redirect_url: string} */
    public function initializePaystack(Payment $payment, User $user, ?string $channel = null): array
    {
        $body = [
            'email' => $user->email,
            'amount' => self::minorUnits($payment->amount),
            'currency' => $payment->currency,
            'reference' => $payment->payment_reference,
            'callback_url' => rtrim((string) config('app.frontend_url', config('app.url')), '/') . '/dashboard',
        ];
        if ($channel) {
            $body['channels'] = [$channel];
        }
        $response = Http::withToken($this->secret('paystack'))->timeout(20)
            ->post('https://api.paystack.co/transaction/initialize', $body)->throw();

        return ['redirect_url' => $response->json('data.authorization_url')];
    }

    /** Server-to-server confirmation of a Paystack charge. Null when the provider does not know the reference. */
    public function fetchPaystackTransaction(string $reference): ?array
    {
        $response = Http::withToken($this->secret('paystack'))->timeout(20)
            ->get('https://api.paystack.co/transaction/verify/' . rawurlencode($reference));
        if ($response->status() === 404) {
            return null;
        }

        return $response->throw()->json('data');
    }

    /** Server-to-server fetch of a Stripe PaymentIntent. */
    public function fetchStripeIntent(string $intentId): ?array
    {
        $response = Http::withToken($this->secret('stripe'))->timeout(20)
            ->get('https://api.stripe.com/v1/payment_intents/' . rawurlencode($intentId));
        if ($response->status() === 404) {
            return null;
        }

        return $response->throw()->json();
    }

    /**
     * True only when the provider says the money arrived AND the amount and currency match what we charged.
     * $report is the provider's own record (fetched by us), not the webhook body.
     */
    public static function reportMatches(string $gateway, array $report, Payment $payment): bool
    {
        $expected = self::minorUnits($payment->amount);
        $currency = strtoupper($payment->currency);

        if ($gateway === 'stripe') {
            return ($report['status'] ?? null) === 'succeeded'
                && (int) ($report['amount_received'] ?? -1) === $expected
                && strtoupper((string) ($report['currency'] ?? '')) === $currency
                && ($report['metadata']['payment_reference'] ?? null) === $payment->payment_reference;
        }

        // paystack
        return ($report['status'] ?? null) === 'success'
            && (int) ($report['amount'] ?? -1) === $expected
            && strtoupper((string) ($report['currency'] ?? '')) === $currency
            && ($report['reference'] ?? null) === $payment->payment_reference;
    }
}
