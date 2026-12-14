<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\User;
use App\Services\MicrosoftLogin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Inicio de sesión con Microsoft en el dominio central.
 *
 * - redirect(): botón del login del panel central.
 * - callback(): a donde vuelve Microsoft, para el panel central y para
 *   las empresas (ver App\Services\MicrosoftLogin).
 */
class MicrosoftLoginController extends Controller
{
    public const NO_ACCOUNT = 'Tu cuenta de Microsoft no tiene acceso a esta plataforma. Pide a un administrador que te cree un usuario con ese mismo correo.';

    public const MICROSOFT_NOT_ALLOWED = 'Tu usuario no tiene habilitado el ingreso con Microsoft. Entra con tu correo y contraseña o pide a otro super administrador que lo habilite.';

    public const PASSWORD_NOT_ALLOWED = 'Tu usuario entra solo con Microsoft: usa el botón «Iniciar sesión con Microsoft».';

    public const FAILED = 'No pudimos iniciar sesión con Microsoft. Inténtalo de nuevo o entra con tu correo y contraseña.';

    public function redirect(Request $request, MicrosoftLogin $microsoft): RedirectResponse
    {
        abort_unless($microsoft->enabled(), 404);

        $nonce = Str::random(40);
        $request->session()->put('microsoft_login.nonce', $nonce);

        return redirect()->away($microsoft->authorizeUrl([
            'target' => 'central',
            'nonce' => $nonce,
        ]));
    }

    /**
     * Confirmar la identidad con Microsoft (en lugar de la contraseña) para
     * entrar a las zonas protegidas del panel central. Sirve sobre todo a
     * los super administradores con «Solo Microsoft».
     */
    public function confirm(Request $request, MicrosoftLogin $microsoft): RedirectResponse
    {
        abort_unless($microsoft->enabled() && $request->user()->loginMethod()->allowsMicrosoft(), 404);

        $nonce = Str::random(40);
        $request->session()->put('microsoft_login.nonce', $nonce);

        return redirect()->away($microsoft->authorizeUrl([
            'target' => 'central',
            'nonce' => $nonce,
            'confirm' => $request->user()->getKey(),
        ]));
    }

    public function callback(Request $request, MicrosoftLogin $microsoft): RedirectResponse
    {
        abort_unless($microsoft->enabled(), 404);

        $state = $microsoft->readState($request->query('state'));

        if ($state === null) {
            return to_route('login')->withErrors(['email' => self::FAILED]);
        }

        $failed = fn (string $message) => ($state['target'] ?? null) === 'tenant'
            ? redirect()->away($this->tenantLoginUrl($state).'?microsoft_error='.urlencode($message))
            : to_route('login')->withErrors(['email' => $message]);

        // El usuario canceló o Microsoft rechazó el inicio.
        if (! is_string($code = $request->query('code'))) {
            return $failed(self::FAILED);
        }

        $email = $microsoft->emailFromCode($code);

        if ($email === null) {
            return $failed(self::FAILED);
        }

        if (($state['target'] ?? null) === 'tenant') {
            return $this->toTenant($state, $email, $microsoft);
        }

        // Panel central: debe ser el mismo navegador que pulsó el botón.
        if (! hash_equals((string) $request->session()->pull('microsoft_login.nonce'), (string) ($state['nonce'] ?? ''))) {
            return $failed(self::FAILED);
        }

        $user = User::whereRaw('lower(email) = ?', [$email])->first();

        if ($user === null) {
            Log::notice('Inicio con Microsoft sin usuario (panel central)', ['correo' => $email]);

            return $failed(self::NO_ACCOUNT);
        }

        // Super administrador con «Solo contraseña».
        if (! $user->loginMethod()->allowsMicrosoft()) {
            return $failed(self::MICROSOFT_NOT_ALLOWED);
        }

        // Confirmación de identidad: debe ser la misma persona que ya está adentro.
        if (isset($state['confirm'])) {
            if ($request->user() === null || $request->user()->getKey() !== $user->getKey() || (int) $state['confirm'] !== $user->getKey()) {
                return to_route('password.confirm')->withErrors([
                    'password' => 'Esa cuenta de Microsoft no es la tuya. Elige la cuenta con la que entraste.',
                ]);
            }

            $request->session()->put('auth.password_confirmed_at', time());

            return redirect()->intended(route('dashboard'));
        }

        Auth::login($user);
        $request->session()->regenerate();
        // Microsoft ya verificó a la persona (con su MFA): cuenta como
        // contraseña confirmada para las páginas que la piden.
        $request->session()->put('auth.password_confirmed_at', time());

        return redirect()->intended(route('dashboard'));
    }

    /**
     * Lleva el correo verificado al dominio de la empresa, que termina el
     * inicio de sesión (ver Tenant\Admin\AuthController::microsoftComplete).
     *
     * @param  array<string, mixed>  $state
     */
    private function toTenant(array $state, string $email, MicrosoftLogin $microsoft): RedirectResponse
    {
        $tenant = Tenant::find($state['tenant'] ?? null);

        // Solo se vuelve a un dominio de esa misma empresa (nunca a otro sitio).
        if (! $tenant instanceof Tenant || ! $this->isTenantHost($tenant, (string) ($state['host'] ?? ''))) {
            return to_route('login')->withErrors(['email' => self::FAILED]);
        }

        return redirect()->away(
            $this->tenantLoginUrl($state).'/microsoft/completar?t='.urlencode(
                $microsoft->handoff($email, $tenant->id, (string) ($state['nonce'] ?? '')),
            ),
        );
    }

    /**
     * @param  array<string, mixed>  $state
     */
    private function tenantLoginUrl(array $state): string
    {
        $scheme = ($state['scheme'] ?? 'https') === 'http' ? 'http' : 'https';

        return "{$scheme}://{$state['host']}/admin/login";
    }

    private function isTenantHost(Tenant $tenant, string $host): bool
    {
        $hostname = Str::lower(Str::before($host, ':'));

        return $hostname !== '' && $tenant->domains()->where('domain', $hostname)->exists();
    }
}
