<?php

namespace App\Http\Controllers\Central;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\User;
use App\Services\CompanyUsers;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

/**
 * El super administrador gestiona los usuarios de una empresa desde el panel
 * central: crea administradores y agentes, les asigna sedes, cambia su rol,
 * su forma de ingreso (contraseña / Microsoft) y los activa o desactiva.
 *
 * Las reglas son las mismas del panel de la empresa (CompanyUsers): nunca
 * queda sin administrador activo, al desactivar a alguien sus PQRSF abiertas
 * quedan libres y una contraseña nueva cierra sus sesiones.
 */
class TenantUserController extends Controller
{
    public function store(Request $request, Tenant $tenant, CompanyUsers $users): RedirectResponse
    {
        CompanyUsers::normalizeEmail($request);

        $user = self::inTenant($tenant, function () use ($request, $users) {
            // Se valida dentro de la empresa: ahí se revisa que el correo no
            // esté repetido y que las sedes existan.
            $data = $request->validate(CompanyUsers::rules(), [], CompanyUsers::attributes());

            return $users->create($data);
        });

        Log::notice('Super administrador creó un usuario de empresa', [
            'empresa' => $tenant->id,
            'usuario' => $user->id,
            'rol' => $user->role?->value,
            'super_administrador' => $request->user()?->id,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Usuario {$user->name} creado en {$tenant->name}."]);

        return back();
    }

    public function update(Request $request, Tenant $tenant, int $user, CompanyUsers $users): RedirectResponse
    {
        CompanyUsers::normalizeEmail($request);

        [$model, $released, $passwordChanged] = self::inTenant($tenant, function () use ($request, $user, $users) {
            $model = User::findOrFail($user);

            $data = $request->validate(CompanyUsers::rules($model), [], CompanyUsers::attributes());

            // Sin «quién» (es el super administrador, no un usuario de la
            // empresa) y sin sesión que conservar: se cierran todas.
            $released = $users->update($model, $data);

            return [$model, $released, filled($data['password'] ?? null)];
        });

        Log::notice('Super administrador editó un usuario de empresa', [
            'empresa' => $tenant->id,
            'usuario' => $model->id,
            'rol' => $model->role?->value,
            'activo' => $model->is_active,
            'ingreso' => $model->loginMethod()->value,
            'cambio_contrasena' => $passwordChanged,
            'super_administrador' => $request->user()?->id,
        ]);

        $message = CompanyUsers::updatedMessage($model, $released);

        if ($passwordChanged) {
            $message .= ' Su contraseña cambió y se cerraron sus sesiones: compártela por un medio seguro.';
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }

    /**
     * Ejecuta el código en la base de la empresa y vuelve siempre a la base
     * central, aunque la validación falle a mitad de camino.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public static function inTenant(Tenant $tenant, Closure $callback): mixed
    {
        try {
            return $tenant->run($callback);
        } finally {
            if (tenancy()->initialized) {
                tenancy()->end();
            }
        }
    }
}
