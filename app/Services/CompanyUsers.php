<?php

namespace App\Services;

use App\Enums\LoginMethod;
use App\Enums\PqrsStatus;
use App\Enums\UserRole;
use App\Models\Sede;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * Usuarios y sedes de una empresa. Los gestiona el super administrador
 * desde el panel central (dentro de $tenant->run()). Reglas:
 *
 * - Los usuarios no se borran: se desactivan (el historial conserva quién
 *   hizo cada actuación).
 * - La empresa nunca queda sin un administrador activo.
 * - Desactivar a alguien o quitarle una sede libera sus PQRSF abiertas.
 * - Una contraseña nueva o una cuenta desactivada cierran sus sesiones.
 *
 * Debe llamarse con la base de la empresa activa.
 */
class CompanyUsers
{
    public function __construct(private PqrsService $pqrs) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function list(?int $meId = null): array
    {
        return array_values(User::query()
            ->with('sedes:id,name')
            ->withCount(['assignedPqrs as open_assigned' => fn ($q) => $q->whereIn('status', PqrsStatus::openValues())])
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role?->value,
                'role_label' => $u->role?->label(),
                'is_active' => $u->is_active,
                'login_method' => $u->loginMethod()->value,
                'sedes' => $u->sedes->map(fn (Sede $s) => ['id' => $s->id, 'name' => $s->name])->values(),
                'open_assigned' => (int) $u->getAttribute('open_assigned'),
                'last_login_at' => $u->last_login_at,
                'created_at' => $u->created_at,
                'is_me' => $meId !== null && $u->id === $meId,
            ])
            ->all());
    }

    /**
     * Los correos se guardan en minúsculas. Se normalizan antes de validar para
     * que la regla «unique» compare exactamente lo que se va a guardar.
     */
    public static function normalizeEmail(Request $request): void
    {
        $email = $request->input('email');

        if (is_string($email)) {
            $request->merge(['email' => Str::lower(trim($email))]);
        }
    }

    /**
     * Reglas de validación del formulario de usuario.
     *
     * @return array<string, mixed>
     */
    public static function rules(?User $user = null): array
    {
        $unique = Rule::unique('users', 'email');

        return [
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:150', $user ? $unique->ignore($user->id) : $unique],
            'role' => ['required', Rule::enum(UserRole::class)],
            'is_active' => [$user ? 'required' : 'nullable', 'boolean'],
            // Opcional para no romper formularios que aún no lo envían.
            'login_method' => ['nullable', Rule::enum(LoginMethod::class)],
            'sedes' => ['nullable', 'array'],
            'sedes.*' => ['integer', Rule::exists('sedes', 'id')],
            // Al crear es obligatoria, salvo si entra solo con Microsoft.
            'password' => $user
                ? ['nullable', 'string', Password::default()]
                : ['required_unless:login_method,microsoft', 'nullable', 'string', Password::default()],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function attributes(): array
    {
        return [
            'name' => 'nombre',
            'email' => 'correo electrónico',
            'role' => 'rol',
            'is_active' => 'estado',
            'login_method' => 'forma de ingreso',
            'sedes' => 'sedes',
            'sedes.*' => 'sede',
            'password' => 'contraseña',
        ];
    }

    /**
     * @param  array<string, mixed>  $data  Validado con rules().
     */
    public function create(array $data): User
    {
        $role = UserRole::from($data['role']);
        $method = LoginMethod::tryFrom((string) ($data['login_method'] ?? '')) ?? LoginMethod::Both;

        $user = new User([
            'name' => trim($data['name']),
            'email' => Str::lower(trim($data['email'])),
            // Solo con Microsoft: una contraseña aleatoria que nadie conoce.
            'password' => filled($data['password'] ?? null) ? $data['password'] : Str::password(40),
        ]);

        DB::transaction(function () use ($user, $role, $method, $data) {
            $user->forceFill([
                'role' => $role,
                'is_active' => true,
                'login_method' => $method,
                'email_verified_at' => now(),
            ])->save();

            $user->sedes()->sync(self::sedesFor($role, $data));
        });

        return $user;
    }

    /**
     * @param  array<string, mixed>  $data  Validado con rules($user).
     * @param  User|null  $by  Quien hace el cambio en el panel de la empresa
     *                         (null si es el super administrador).
     * @param  string|null  $keepSessionId  Sesión que no se cierra (la de quien edita).
     * @return int PQRSF abiertas que quedaron sin responsable.
     */
    public function update(User $user, array $data, ?User $by = null, ?string $keepSessionId = null): int
    {
        $role = UserRole::from($data['role']);
        $isActive = (bool) $data['is_active'];
        $method = LoginMethod::tryFrom((string) ($data['login_method'] ?? '')) ?? $user->loginMethod();
        $isMe = $by !== null && $user->id === $by->id;

        if ($isMe && ($role !== $user->role || ! $isActive)) {
            throw ValidationException::withMessages([
                'role' => 'No puedes cambiar tu propio rol ni desactivarte. Pídeselo a otro administrador.',
            ]);
        }

        if ($isMe && $method !== $user->loginMethod()) {
            throw ValidationException::withMessages([
                'login_method' => 'No puedes cambiar tu propia forma de ingreso. Pídeselo a otro administrador.',
            ]);
        }

        // Si hasta ahora solo entraba con Microsoft, su contraseña es aleatoria:
        // para habilitarle la contraseña hay que darle una.
        if (! $user->loginMethod()->allowsPassword() && $method->allowsPassword() && blank($data['password'] ?? null)) {
            throw ValidationException::withMessages([
                'password' => 'Ponle una contraseña: hasta ahora solo entraba con Microsoft.',
            ]);
        }

        $stopsBeingActiveAdmin = $user->isAdmin() && $user->is_active && ($role !== UserRole::Admin || ! $isActive);

        if ($stopsBeingActiveAdmin && User::where('role', UserRole::Admin)->where('is_active', true)->count() <= 1) {
            throw ValidationException::withMessages([
                'role' => 'La empresa debe tener al menos un administrador activo.',
            ]);
        }

        $deactivated = $user->is_active && ! $isActive;
        $passwordChanged = filled($data['password'] ?? null);
        // Pasar a «solo Microsoft» también cierra las sesiones abiertas con contraseña.
        $lostPassword = $user->loginMethod()->allowsPassword() && ! $method->allowsPassword();

        return DB::transaction(function () use ($user, $data, $role, $isActive, $method, $deactivated, $passwordChanged, $lostPassword, $stopsBeingActiveAdmin, $keepSessionId, $by) {
            // Bloquea a los administradores mientras dure el cambio: si dos se
            // quitan el rol al mismo tiempo, el segundo espera al primero y la
            // revisión de abajo ve el resultado real.
            if ($stopsBeingActiveAdmin) {
                User::where('role', UserRole::Admin)->lockForUpdate()->get(['id']);
            }

            $user->fill([
                'name' => trim($data['name']),
                'email' => Str::lower(trim($data['email'])),
            ]);

            if ($passwordChanged) {
                $user->password = $data['password'];
            }

            $user->forceFill(['role' => $role, 'is_active' => $isActive, 'login_method' => $method]);

            if ($deactivated || $passwordChanged || $lostPassword) {
                // Cierra sus sesiones abiertas (menos la de quien hace el cambio)
                // y anula el «Recordarme».
                $user->setRememberToken(Str::random(60));
                DB::table('sessions')
                    ->where('user_id', $user->id)
                    ->when($keepSessionId, fn ($q) => $q->where('id', '!=', $keepSessionId))
                    ->delete();
            }

            $user->save();

            // Se vuelve a contar después de escribir (con los administradores
            // bloqueados arriba): la empresa nunca queda sin administrador.
            if ($stopsBeingActiveAdmin && ! User::where('role', UserRole::Admin)->where('is_active', true)->exists()) {
                throw ValidationException::withMessages([
                    'role' => 'La empresa debe tener al menos un administrador activo.',
                ]);
            }

            $user->sedes()->sync(self::sedesFor($role, $data));

            // Si lo desactivaron o perdió acceso a una sede, sus PQRSF abiertas
            // quedan sin responsable para que alguien de la sede las tome.
            return $this->pqrs->releaseInactiveAssignments($user, $by)
                + $this->pqrs->releaseInaccessibleAssignments($user, $by);
        });
    }

    /**
     * Mensaje para el aviso después de editar.
     */
    public static function updatedMessage(User $user, int $released): string
    {
        $message = "Usuario {$user->name} actualizado.";

        if ($released > 0) {
            $message .= " {$released} ".($released === 1 ? 'solicitud abierta quedó' : 'solicitudes abiertas quedaron').' sin responsable para que otra persona de la sede las tome.';
        }

        return $message;
    }

    /*
    |--------------------------------------------------------------------------
    | Sedes
    |--------------------------------------------------------------------------
    */

    /**
     * @return list<array<string, mixed>>
     */
    public function sedes(): array
    {
        return array_values(Sede::query()
            ->withCount([
                'users as agents_count' => fn ($q) => $q->where('is_active', true),
                'pqrs as open_pqrs_count' => fn ($q) => $q->whereIn('status', PqrsStatus::openValues()),
                'pqrs as total_pqrs_count',
            ])
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (Sede $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'city' => $s->city,
                'code' => $s->code,
                'country' => $s->country,
                'is_active' => $s->is_active,
                'agents_count' => (int) $s->getAttribute('agents_count'),
                'open_pqrs_count' => (int) $s->getAttribute('open_pqrs_count'),
                'total_pqrs_count' => (int) $s->getAttribute('total_pqrs_count'),
            ])
            ->all());
    }

    /**
     * @return array<string, mixed>
     */
    public static function sedeRules(?Sede $sede = null): array
    {
        $unique = Rule::unique('sedes', 'name');
        $uniqueCode = Rule::unique('sedes', 'code');

        return array_filter([
            'name' => ['required', 'string', 'max:120', $sede ? $unique->ignore($sede->id) : $unique],
            // Ciudad: el portal la pide antes que la sede.
            'city' => ['nullable', 'string', 'max:80'],
            // Letras y números: va dentro del radicado (PQRS-33-2026-0019).
            'code' => ['nullable', 'string', 'max:10', 'regex:/^[A-Z0-9]+$/', $sede ? $uniqueCode->ignore($sede->id) : $uniqueCode],
            // País: define los festivos con los que se cuentan los días hábiles.
            'country' => ['sometimes', 'string', Rule::in(array_keys((array) config('pqrs.countries', [])))],
            'is_active' => $sede ? ['required', 'boolean'] : null,
        ]);
    }

    /**
     * @return array<string, string>
     */
    public static function sedeAttributes(): array
    {
        return ['name' => 'nombre', 'city' => 'ciudad', 'code' => 'código', 'country' => 'país', 'is_active' => 'estado'];
    }

    /**
     * @return array<string, string>
     */
    public static function sedeMessages(): array
    {
        return ['code.regex' => 'El código solo admite letras y números, sin espacios.'];
    }

    /**
     * El código se guarda en mayúsculas y sin espacios. Vacío = sin código.
     * Si el formulario no lo envía, no se toca.
     */
    public static function normalizeSede(Request $request): void
    {
        if (! $request->has('code')) {
            return;
        }

        $code = $request->input('code');

        $request->merge(['code' => is_string($code) && trim($code) !== '' ? Str::upper(trim($code)) : null]);
    }

    /**
     * @param  array<string, mixed>  $data  Validado con sedeRules().
     * @return array<string, mixed>
     */
    public static function sedeAttributesFrom(array $data): array
    {
        $attributes = ['name' => trim($data['name'])];

        if (array_key_exists('city', $data)) {
            $attributes['city'] = filled($data['city']) ? trim($data['city']) : null;
        }

        if (array_key_exists('code', $data)) {
            $attributes['code'] = $data['code'];
        }

        if (array_key_exists('country', $data)) {
            $attributes['country'] = $data['country'];
        }

        if (array_key_exists('is_active', $data)) {
            $attributes['is_active'] = (bool) $data['is_active'];
        }

        return $attributes;
    }

    /**
     * Sedes que se guardan para el usuario. Los administradores ven todas,
     * así que no se les asigna ninguna.
     *
     * @param  array<string, mixed>  $data
     * @return list<int>
     */
    public static function sedesFor(UserRole $role, array $data): array
    {
        if ($role === UserRole::Admin) {
            return [];
        }

        return array_values(array_unique(array_map('intval', (array) ($data['sedes'] ?? []))));
    }
}
