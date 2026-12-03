<?php

namespace App\Http\Middleware;

use App\Models\Pqrs;
use App\Models\Tenant;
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
                'theme' => $tenant->resolvedTheme(),
            ] : null,
            'auth' => [
                'user' => $request->user(),
            ],
            // Dónde se está: panel central o una empresa. (Ojo: algunas páginas
            // centrales reciben su propio prop «tenant» con la empresa editada.)
            'context' => $tenant instanceof Tenant ? 'tenant' : 'central',
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Campana del panel de la empresa: PQRS abiertas asignadas a mí
            // (solo las de sedes que puedo ver, igual que la lista).
            'myOpenPqrs' => fn () => $this->myOpenPqrsQuery($request)?->count(),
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

    /**
     * PQRS abiertas asignadas al usuario actual, dentro de una empresa.
     *
     * @return \Illuminate\Database\Eloquent\Builder<Pqrs>|null
     */
    private function myOpenPqrsQuery(Request $request): ?\Illuminate\Database\Eloquent\Builder
    {
        $user = $request->user();

        if (! tenant() instanceof Tenant || ! $user || ! method_exists($user, 'accessibleSedeIds')) {
            return null;
        }

        return Pqrs::query()
            ->visibleTo($user)
            ->open()
            ->where('assigned_to', $user->id);
    }
}
