<?php

namespace App\Services;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * Inicio de sesión con Microsoft (Entra ID), flujo «authorization code».
 *
 * Microsoft solo acepta URLs de retorno registradas, y cada empresa tiene
 * su propio dominio. Por eso todas vuelven al dominio central
 * (/auth/microsoft/callback) y desde ahí, si el inicio empezó en una
 * empresa, se le entrega a su dominio un pase cifrado de un solo uso que
 * vence en 2 minutos y solo sirve en el navegador que inició el proceso
 * (lleva un número aleatorio guardado en su sesión).
 *
 * Solo entran usuarios que ya existen en la plataforma con ese correo: no
 * se crean usuarios nuevos.
 */
class MicrosoftLogin
{
    /** Minutos para completar el inicio en Microsoft. */
    private const STATE_MINUTES = 10;

    /** Segundos de validez del pase entre el dominio central y el de la empresa. */
    private const HANDOFF_SECONDS = 120;

    public function enabled(): bool
    {
        return (bool) config('services.microsoft_login.enabled')
            && filled(config('services.microsoft_login.client_id'))
            && filled(config('services.microsoft_login.client_secret'));
    }

    public function callbackUrl(): string
    {
        return config('services.microsoft_login.redirect')
            ?: rtrim((string) config('app.url'), '/').'/auth/microsoft/callback';
    }

    /**
     * Dirección de Microsoft a la que se envía al usuario.
     *
     * @param  array<string, mixed>  $state  Datos que vuelven en el callback (van cifrados).
     */
    public function authorizeUrl(array $state): string
    {
        $state['exp'] = now()->addMinutes(self::STATE_MINUTES)->getTimestamp();

        return $this->endpoint('authorize').'?'.http_build_query([
            'client_id' => config('services.microsoft_login.client_id'),
            'response_type' => 'code',
            'redirect_uri' => $this->callbackUrl(),
            'response_mode' => 'query',
            'scope' => 'openid profile email User.Read',
            'state' => Crypt::encryptString(json_encode($state, JSON_THROW_ON_ERROR)),
            // Que elija la cuenta (útil en equipos compartidos).
            'prompt' => 'select_account',
        ]);
    }

    /**
     * @return array<string, mixed>|null  Nulo si no es válido o ya venció.
     */
    public function readState(?string $state): ?array
    {
        return $this->decrypt($state);
    }

    /**
     * Cambia el código que devolvió Microsoft por el correo del usuario.
     * El correo se pide a Microsoft Graph con el token recién emitido, así
     * que no hay que validar firmas de tokens a mano.
     */
    public function emailFromCode(string $code): ?string
    {
        try {
            $token = Http::asForm()->timeout(15)->post($this->endpoint('token'), [
                'client_id' => config('services.microsoft_login.client_id'),
                'client_secret' => config('services.microsoft_login.client_secret'),
                'grant_type' => 'authorization_code',
                'code' => $code,
                'redirect_uri' => $this->callbackUrl(),
                'scope' => 'openid profile email User.Read',
            ])->throw()->json('access_token');

            if (! is_string($token) || $token === '') {
                return null;
            }

            $me = Http::withToken($token)->timeout(15)
                ->get('https://graph.microsoft.com/v1.0/me', ['$select' => 'mail,userPrincipalName'])
                ->throw()
                ->json();
        } catch (Throwable $e) {
            report($e);

            return null;
        }

        $email = $me['mail'] ?? null ?: ($me['userPrincipalName'] ?? null);

        return is_string($email) && str_contains($email, '@') ? Str::lower(trim($email)) : null;
    }

    /**
     * Pase cifrado para terminar el inicio en el dominio de la empresa.
     */
    public function handoff(string $email, string $tenantId, string $nonce): string
    {
        return Crypt::encryptString(json_encode([
            'email' => $email,
            'tenant' => $tenantId,
            'nonce' => $nonce,
            'exp' => now()->addSeconds(self::HANDOFF_SECONDS)->getTimestamp(),
        ], JSON_THROW_ON_ERROR));
    }

    /**
     * @return array{email: string, tenant: string, nonce: string}|null
     */
    public function readHandoff(?string $payload): ?array
    {
        $data = $this->decrypt($payload);

        return isset($data['email'], $data['tenant'], $data['nonce']) ? $data : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decrypt(?string $value): ?array
    {
        if (! is_string($value) || $value === '') {
            return null;
        }

        try {
            $data = json_decode(Crypt::decryptString($value), true, flags: JSON_THROW_ON_ERROR);
        } catch (DecryptException|\JsonException) {
            return null;
        }

        if (! is_array($data) || ! is_int($data['exp'] ?? null) || $data['exp'] < now()->getTimestamp()) {
            return null;
        }

        return $data;
    }

    private function endpoint(string $action): string
    {
        $tenant = config('services.microsoft_login.tenant') ?: 'organizations';

        return "https://login.microsoftonline.com/{$tenant}/oauth2/v2.0/{$action}";
    }
}
