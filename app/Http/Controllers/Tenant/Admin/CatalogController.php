<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Enums\RiskLevel;
use App\Http\Controllers\Controller;
use App\Http\Requests\Central\UpdateTenantFormRequest;
use App\Models\Tenant;
use App\Support\Catalogs;
use App\Support\Sla;
use App\Support\TenantDefaults;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Catálogos y plazos que ajusta el administrador de la empresa:
 * programas de atención, áreas, motivos de queja y de reclamo, atributos
 * de calidad, EPS y el plazo de respuesta de cada clasificación.
 *
 * El resto del formulario (tipos habilitados, campos, textos, formato del
 * radicado) lo sigue manejando el super administrador.
 */
class CatalogController extends Controller
{
    public function edit(): Response
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();

        return Inertia::render('tenant/admin/catalogs', [
            'settings' => self::settingsFrom($schema),
            'riskLevels' => ! empty($schema['risk_levels'])
                ? array_map(fn (array $r) => ['value' => $r['value'], 'label' => $r['label']], RiskLevel::options())
                : [],
            'slaUnits' => Sla::unitOptions(),
            'template' => [...Catalogs::healthTemplate(), 'services' => Catalogs::healthPrograms()],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        /** @var Tenant $tenant */
        $tenant = tenant();
        $schema = $tenant->resolvedFormSchema();
        $typeKeys = array_column($schema['types'], 'key');

        $validator = validator($request->all(), [
            ...UpdateTenantFormRequest::catalogRules(),
            'catalogs' => ['required', 'array'],
            'services' => ['present', 'array', 'max:40'],
            'services.*' => ['required', 'string', 'max:120', 'distinct:ignore_case'],
            'types' => ['required', 'array'],
            'types.*.key' => ['required', 'distinct', Rule::in($typeKeys)],
            'types.*.sla_days' => ['required', 'integer', 'min:1', 'max:'.max(Sla::MAX)],
            'types.*.sla_unit' => ['required', Rule::in(Sla::UNITS)],
            'risk_sla' => ['sometimes', 'array'],
            'risk_sla.*.value' => ['required', 'integer', 'min:1', 'max:'.max(Sla::MAX)],
            'risk_sla.*.unit' => ['required', Rule::in(Sla::UNITS)],
        ], [
            'services.*.distinct' => 'Hay un programa repetido.',
        ], [
            'services.*' => 'programa',
            'types.*.sla_days' => 'plazo de respuesta',
            'risk_sla.*.value' => 'plazo del nivel de riesgo',
        ]);

        $validator->after(function (Validator $validator) use ($request) {
            foreach ((array) $request->input('types', []) as $i => $type) {
                $unit = in_array($type['sla_unit'] ?? null, Sla::UNITS, true) ? $type['sla_unit'] : Sla::BUSINESS_DAYS;

                if ((int) ($type['sla_days'] ?? 0) > Sla::MAX[$unit]) {
                    $validator->errors()->add("types.{$i}.sla_days", 'El plazo máximo es '.Sla::label(['value' => Sla::MAX[$unit], 'unit' => $unit]).'.');
                }
            }

            foreach ((array) $request->input('risk_sla', []) as $level => $sla) {
                if (RiskLevel::tryFrom((string) $level) === null) {
                    $validator->errors()->add('risk_sla', 'Nivel de riesgo desconocido.');
                }
            }
        });

        $data = $validator->validate();

        // Solo cambian el plazo de cada tipo; el nombre, la descripción y si
        // está habilitado siguen como los dejó el super administrador.
        $sla = collect($data['types'])->keyBy('key');
        $schema['types'] = array_map(fn (array $type) => $sla->has($type['key'])
            ? [...$type, 'sla_days' => (int) $sla[$type['key']]['sla_days'], 'sla_unit' => $sla[$type['key']]['sla_unit']]
            : $type, $schema['types']);

        if (isset($data['risk_sla'])) {
            $schema['risk_sla'] = [...$schema['risk_sla'], ...$data['risk_sla']];
        }

        $schema['services'] = array_values(array_map('trim', $data['services']));
        $schema['catalogs'] = $data['catalogs'];

        $tenant->form_schema = TenantDefaults::mergeFormSchema($schema, $tenant->portalLocale());
        $tenant->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Catálogos y plazos actualizados.']);

        return back();
    }

    /**
     * Lo que se edita en esta pantalla (también lo usa el panel central).
     *
     * @param  array<string, mixed>  $schema  Formulario resuelto
     * @return array<string, mixed>
     */
    public static function settingsFrom(array $schema): array
    {
        return [
            'types' => array_map(fn (array $t) => [
                'key' => $t['key'],
                'label' => $t['label'],
                'enabled' => (bool) $t['enabled'],
                'sla_days' => $t['sla_days'],
                'sla_unit' => $t['sla_unit'],
            ], $schema['types']),
            'risk_sla' => $schema['risk_sla'],
            'services' => $schema['services'],
            'catalogs' => $schema['catalogs'],
        ];
    }
}
