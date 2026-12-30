<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Http\Controllers\Auth\MicrosoftLoginController;
use App\Models\User;
use App\Services\MicrosoftLogin;
use App\Support\TooManyAttempts;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);

        // Login del panel central: los super administradores con «Solo
        // Microsoft» no entran con contraseña.
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = User::whereRaw('lower(email) = ?', [Str::lower(trim((string) $request->input(Fortify::username())))])->first();

            if ($user === null || ! Hash::check((string) $request->input('password'), $user->password)) {
                return null;
            }

            if (! $user->loginMethod()->allowsPassword()) {
                throw ValidationException::withMessages([
                    Fortify::username() => MicrosoftLoginController::PASSWORD_NOT_ALLOWED,
                ]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'status' => $request->session()->get('status'),
            // Botón «Iniciar sesión con Microsoft» (Entra ID).
            'microsoftLogin' => app(MicrosoftLogin::class)->enabled(),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn (Request $request) => Inertia::render('auth/confirm-password', [
            // Super administradores con Microsoft: pueden confirmar con su cuenta.
            'microsoftConfirm' => app(MicrosoftLogin::class)->enabled()
                && $request->user()?->loginMethod()->allowsMicrosoft() === true,
            // Con «Solo Microsoft» no se muestra el campo de contraseña.
            'passwordAllowed' => $request->user()?->loginMethod()->allowsPassword() ?? true,
        ]));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        // Por correo (adivinar una contraseña) y por conexión (probar muchos
        // correos con una contraseña común). Si se pasa, aviso en el formulario.
        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return [
                Limit::perMinute(5)->by($throttleKey)->response(TooManyAttempts::backTo('email')),
                Limit::perMinute(20)->by('login-ip|'.$request->ip())->response(TooManyAttempts::backTo('email')),
            ];
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}
