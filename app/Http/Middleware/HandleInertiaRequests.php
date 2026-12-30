<?php

namespace App\Http\Middleware;

use App\Models\Pqrs;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $tenant = tenant();

        return [
            ...parent::share($request),
            'name' => $tenant instanceof Tenant ? $tenant->name : config('app.name'),
            'tenant' => $tenant instanceof Tenant ? [
                'id' => $tenant->id,
                'name' => $tenant->name,
                // Idioma del portal público (ver App\Support\Locales).
                'locale' => $tenant->portalLocale(),
                'theme' => $tenant->resolvedTheme(),
            ] : null,
            'auth' => [
                'user' => $request->user(),
                // Panel de una empresa: puede registrar PQRSF que llegan por
                // buzón, correo o escrito (administrador, o profesional/agente
                // con al menos una sede activa). Muestra «Registrar PQRSF» en el menú.
                'can_register_pqrs' => $this->canRegisterPqrs($request),
            ],
            // Dónde se está: panel central o una empresa. (Ojo: algunas páginas
            // centrales reciben su propio prop «tenant» con la empresa editada.)
            'context' => $tenant instanceof Tenant ? 'tenant' : 'central',
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Campana del panel de la empresa: PQRSF abiertas asignadas a mí
            // (solo las de sedes que puedo ver, igual que la lista).
            'myOpenPqrs' => fn () => $this->myOpenPqrsQuery($request)?->count(),
            // Radicados de todas ellas: el navegador recuerda cuáles ya vio
            // y la campana solo cuenta las nuevas.
            'myOpenPqrsIds' => fn () => $this->myOpenPqrsQuery($request)
                ?->latest('id')
                ->limit(500)
                ->pluck('radicado')
                ->values(),
            // Las más urgentes, para el menú de la campana.
            'myOpenPqrsList' => fn () => $this->myOpenPqrsQuery($request)
                ?->orderByRaw('due_at is null')
                ->orderBy('due_at')
                ->latest('id')
                ->limit(6)
                ->get(['id', 'radicado', 'subject', 'requester_name', 'status', 'due_at'])
                ->map(fn (Pqrs $p) => [
                    'radicado' => $p->radicado,
                    'subject' => $p->subject,
                    'requester_name' => $p->requester_name,
                    'due_at' => $p->due_at?->toIso8601String(),
                    'overdue' => $p->isOverdue(),
                ])
                ->values(),
        ];
    }

    private function canRegisterPqrs(Request $request): bool
    {
        $user = $request->user();

        if (! tenant() instanceof Tenant || ! $user instanceof User || ! $request->is('admin', 'admin/*')) {
            return false;
        }

        return $user->isAdmin() || $user->sedes()->where('is_active', true)->exists();
    }

    /**
     * PQRSF abiertas asignadas al usuario actual, dentro de una empresa.
     *
     * @return Builder<Pqrs>|null
     */
    private function myOpenPqrsQuery(Request $request): ?Builder
    {
        $user = $request->user();

        // Solo en el panel de la empresa: en el portal público no hay
        // campana (y la sesión podría ser de otro panel, p. ej. el central).
        if (! tenant() instanceof Tenant || ! $user || ! $request->is('admin', 'admin/*')) {
            return null;
        }

        return Pqrs::query()
            ->visibleTo($user)
            ->open()
            ->where('assigned_to', $user->id);
    }
}
