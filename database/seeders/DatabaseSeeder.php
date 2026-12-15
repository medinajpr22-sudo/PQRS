<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Datos iniciales de la base central. No trae ningún usuario por defecto:
 * un correo o una contraseña escritos en el código terminan siendo una
 * puerta abierta en producción.
 *
 * El primer super administrador se crea con:
 *
 *     php artisan pqrs:super-admin
 *
 * (pide la contraseña sin mostrarla y no la deja guardada en ningún lado).
 *
 * Opcional, para un despliegue automático: si PQRS_SUPER_ADMIN_EMAIL y
 * PQRS_SUPER_ADMIN_PASSWORD están en el .env, lo crea con esos datos. Si ese
 * correo ya existe, no le toca la contraseña. Después de entrar, borra
 * PQRS_SUPER_ADMIN_PASSWORD del .env.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $email = mb_strtolower(trim((string) config('pqrs.super_admin.email')));
        $password = (string) config('pqrs.super_admin.password');

        if ($email === '' || $password === '') {
            $this->command?->info('Sin super administrador en el .env. Créalo con: php artisan pqrs:super-admin');

            return;
        }

        $user = User::firstOrCreate(
            ['email' => $email],
            [
                'name' => 'Super Administrador',
                'password' => $password,
                'email_verified_at' => now(),
            ],
        );

        $this->command?->info($user->wasRecentlyCreated
            ? "Super administrador creado: {$user->email}. Borra PQRS_SUPER_ADMIN_PASSWORD del .env."
            : "El super administrador {$user->email} ya existía: no se cambió su contraseña.");
    }
}
