<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Auth\MicrosoftLoginController;
use App\Models\User;
use App\Services\MicrosoftLogin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Inicio de sesión del personal de la empresa (administrador y agentes) (usuarios de la BD del tenant).
 */
class AuthController extends Controller
{
    /** El usuario existe, pero su forma de ingreso no incluye Microsoft. */
    public const MICROSOFT_NOT_ALLOWED = 'Tu usuario no tiene habilitado el ingreso con Microsoft. Entra con tu correo y contraseña o pide a un administrador que lo habilite.';

    public function create(Request $request, MicrosoftLogin $microsoft): Response
    {
        return Inertia::render('tenant/admin/login', [
            'microsoftLogin' => $microsoft->enabled(),
            // Error que trae de vuelta el inicio con Microsoft.
            'microsoftError' => is_string($e = $request->query('microsoft_error'))
                && in_array($e, [MicrosoftLoginController::NO_ACCOUNT, MicrosoftLoginController::FAILED], true) ? $e : null,
        ]);
    }

    /**
     * Botón «Iniciar sesión con Microsoft». Microsoft vuelve al dominio
     * central y este nos devuelve el correo verificado (microsoftComplete).
     */
    public function microsoftRedirect(Request $request, MicrosoftLogin $microsoft): RedirectResponse
    {
        abort_unless($microsoft->enabled(), 404);

        $nonce = Str::random(40);
        $request->session()->put('microsoft_login.nonce', $nonce);

        return redirect()->away($microsoft->authorizeUrl([
            'target' => 'tenant',
            'tenant' => tenant('id'),
            'host' => $request->getHttpHost(),
            'scheme' => $request->getScheme(),
            'nonce' => $nonce,
        ]));
    }

    /**
     * Termina el inicio con Microsoft: solo entra quien ya es usuario
     * activo de la empresa con ese correo.
     */
    public function microsoftComplete(Request $request, MicrosoftLogin $microsoft): RedirectResponse
    {
        abort_unless($microsoft->enabled(), 404);

        $pass = $microsoft->readHandoff($request->query('t'));
        $nonce = (string) $request->session()->pull('microsoft_login.nonce');

        // El pase debe ser de esta empresa y de este mismo navegador.
        if ($pass === null || $pass['tenant'] !== tenant('id') || $nonce === '' || ! hash_equals($nonce, (string) $pass['nonce'])) {
            return to_route('tenant.admin.login')->withErrors(['email' => MicrosoftLoginController::FAILED]);
        }

        $user = User::where('email', Str::lower($pass['email']))->first();

        if ($user === null || ! $user->is_active) {
            return to_route('tenant.admin.login')->withErrors(['email' => MicrosoftLoginController::NO_ACCOUNT]);
        }

        if (! $user->loginMethod()->allowsMicrosoft()) {
            return to_route('tenant.admin.login')->withErrors(['email' => self::MICROSOFT_NOT_ALLOWED]);
        }

        Auth::login($user);
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->saveQuietly();

        return redirect()->intended(route('tenant.admin.dashboard'));
    }

    public function store(Request $request): RedirectResponse
    {
        // Los correos del personal se guardan en minúsculas.
        if (is_string($email = $request->input('email'))) {
            $request->merge(['email' => Str::lower(trim($email))]);
        }

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [], ['email' => 'correo electrónico', 'password' => 'contraseña']);

        // No entran los usuarios desactivados ni los que solo pueden entrar
        // con Microsoft (su contraseña es aleatoria, pero se revisa igual).
        if (! Auth::attemptWhen(
            $credentials,
            fn (User $user) => $user->is_active && $user->loginMethod()->allowsPassword(),
            $request->boolean('remember'),
        )) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        $request->session()->regenerate();

        // Para la columna «Último acceso» de Usuarios.
        $request->user()->forceFill(['last_login_at' => now()])->saveQuietly();

        return redirect()->intended(route('tenant.admin.dashboard'));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return to_route('tenant.admin.login');
    }
}
