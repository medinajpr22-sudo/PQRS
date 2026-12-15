<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\UserSessions;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Crea o quita super administradores desde la consola del servidor.
 *
 *   php artisan pqrs:super-admin                       crea uno (pregunta los datos)
 *   php artisan pqrs:super-admin --quitar=correo@x.co  quita uno
 *
 * La contraseña se escribe sin que se vea y nunca se imprime ni se guarda en
 * el .env. En producción debe ser fuerte (12+ caracteres, mayúsculas,
 * minúsculas, números y símbolos) y no estar en filtraciones conocidas.
 */
class SuperAdminCommand extends Command
{
    protected $signature = 'pqrs:super-admin
                            {--quitar= : Correo del super administrador que se va a quitar}';

    protected $description = 'Crea un super administrador (o quita uno con --quitar)';

    public function handle(): int
    {
        // Solo usuarios de la base central (no los de una empresa).
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        $remove = $this->option('quitar');

        return is_string($remove) && $remove !== '' ? $this->remove($remove) : $this->create();
    }

    private function create(): int
    {
        $name = trim((string) $this->ask('Nombre'));
        $email = mb_strtolower(trim((string) $this->ask('Correo')));
        $password = (string) $this->secret('Contraseña (no se muestra)');

        $validator = Validator::make(
            ['name' => $name, 'email' => $email, 'password' => $password],
            [
                'name' => ['required', 'string', 'max:150'],
                'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')],
                'password' => ['required', 'string', Password::default()],
            ],
            [],
            ['name' => 'nombre', 'email' => 'correo', 'password' => 'contraseña'],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if (! hash_equals($password, (string) $this->secret('Repite la contraseña'))) {
            $this->error('Las contraseñas no coinciden.');

            return self::FAILURE;
        }

        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'email_verified_at' => now(),
        ])->save();

        Log::notice('Super administrador creado desde la consola', ['usuario' => $user->id, 'correo' => $user->email]);

        $this->info("Super administrador creado: {$user->email}");

        return self::SUCCESS;
    }

    private function remove(string $email): int
    {
        $user = User::whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])->first();

        if ($user === null) {
            $this->error("No hay ningún super administrador con el correo {$email}.");

            return self::FAILURE;
        }

        if (User::count() <= 1) {
            $this->error('Es el último super administrador: crea otro antes de quitarlo.');

            return self::FAILURE;
        }

        if (! $this->confirm("¿Eliminar al super administrador {$user->email}?")) {
            return self::FAILURE;
        }

        $user->delete();
        // Cierra sus sesiones abiertas y anula un enlace de recuperación pendiente.
        UserSessions::end($user);
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();

        Log::notice('Super administrador eliminado desde la consola', ['usuario' => $user->id, 'correo' => $user->email]);

        $this->info("Super administrador {$user->email} eliminado.");

        return self::SUCCESS;
    }
}
