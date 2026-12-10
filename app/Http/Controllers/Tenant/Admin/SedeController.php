<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Http\Controllers\Controller;
use App\Models\Sede;
use App\Services\CompanyUsers;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Sedes de la empresa (solo el administrador de empresa).
 *
 * Las sedes no se borran: se desactivan. Una sede inactiva ya no aparece
 * en el formulario público, pero sus PQRSF y sus agentes se conservan.
 */
class SedeController extends Controller
{
    public function index(CompanyUsers $users): Response
    {
        return Inertia::render('tenant/admin/sedes/index', [
            'sedes' => $users->sedes(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        CompanyUsers::normalizeSede($request);
        $data = $request->validate(CompanyUsers::sedeRules(), CompanyUsers::sedeMessages(), CompanyUsers::sedeAttributes());

        $sede = Sede::create([...CompanyUsers::sedeAttributesFrom($data), 'is_active' => true]);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Sede {$sede->name} creada. Asígnala a los agentes que la atienden."]);

        return back();
    }

    public function update(Request $request, Sede $sede): RedirectResponse
    {
        CompanyUsers::normalizeSede($request);
        $data = $request->validate(CompanyUsers::sedeRules($sede), CompanyUsers::sedeMessages(), CompanyUsers::sedeAttributes());

        $sede->update(CompanyUsers::sedeAttributesFrom($data));

        Inertia::flash('toast', ['type' => 'success', 'message' => "Sede {$sede->name} actualizada."]);

        return back();
    }

    /**
     * Sedes para elegir al crear o editar un agente.
     *
     * @return list<array{value: int, label: string}>
     */
    public static function options(): array
    {
        return array_values(Sede::query()
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get(['id', 'name', 'is_active'])
            ->map(fn (Sede $s) => [
                'value' => $s->id,
                'label' => $s->is_active ? $s->name : "{$s->name} (inactiva)",
            ])
            ->all());
    }
}
