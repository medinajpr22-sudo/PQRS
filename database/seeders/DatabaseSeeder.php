<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Datos iniciales de la base de datos central: solo el super
     * administrador. Las empresas se crean desde el panel central.
     *
     * Toma PQRS_SUPER_ADMIN_EMAIL y PQRS_SUPER_ADMIN_PASSWORD del .env
     * (config/pqrs.php → super_admin). En local, si no hay contraseña,
     * usa una por defecto y la muestra en la consola.
     */
    public function run(): void
    {
        $email = (string) config('pqrs.super_admin.email', 'admin@pqrs.test');
        $password = config('pqrs.super_admin.password');

        if (blank($password)) {
            if (app()->isProduction()) {
                $this->command?->error('Define PQRS_SUPER_ADMIN_PASSWORD en el .env para crear el super administrador.');

                return;
            }

            $password = 'Pqrs.Local2026*';
        }

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => 'Super Administrador',
                'password' => $password,
                'email_verified_at' => now(),
            ],
        );

        $this->command?->info(app()->isProduction()
            ? "Super administrador listo: {$user->email}"
            : "Super administrador listo: {$user->email} / {$password}");
    }
}
