<?php

namespace App\Http\Controllers\Central;

use App\Enums\LoginMethod;
use App\Enums\RiskLevel;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Central\StoreTenantRequest;
use App\Http\Requests\Central\UpdateTenantRequest;
use App\Models\Sede;
use App\Models\Tenant;
use App\Services\CompanyUsers;
use App\Services\MicrosoftLogin;
use App\Services\PqrsReport;
use App\Services\TenantProvisioner;
use App\Support\Catalogs;
use App\Support\Locales;
use App\Support\Sla;
use App\Support\TenantDefaults;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TenantController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search'));
        $status = $request->query('status');

        $tenants = Tenant::query()
            ->with('domains')
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->whereLike('name', "%{$search}%")
                ->orWhereLike('id', "%{$search}%")
                ->orWhereLike('nit', "%{$search}%")))
            ->when(in_array($status, [Tenant::STATUS_ACTIVE, Tenant::STATUS_SUSPENDED], true), fn ($q) => $q->where('status', $status))
            ->orderBy('name')
            ->paginate(12)
            ->withQueryString()
            ->through(fn (Tenant $tenant) => $this->summary($tenant));

        return Inertia::render('tenants/index', [
            'tenants' => $tenants,
            'filters' => ['search' => $search, 'status' => $status],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('tenants/create', [
            'plans' => Tenant::PLANS,
            'planColors' => self::planColors(),
            'locales' => Locales::options(),
            'baseDomain' => config('tenancy.central_domains')[0],
        ]);
    }

    public function store(StoreTenantRequest $request, TenantProvisioner $provisioner): RedirectResponse
    {
        $data = $request->validated();

        $tenant = $provisioner->create([
            ...$data,
            'id' => $data['subdomain'],
            'domain' => Tenant::subdomainToDomain($data['subdomain']),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Empresa «{$tenant->name}» creada. Ahora personaliza su diseño y formulario."]);

        return to_route('tenants.edit', $tenant);
    }

    public function edit(Tenant $tenant, CompanyUsers $companyUsers, MicrosoftLogin $microsoft): Response
    {
        $tenant->load('domains');

        return Inertia::render('tenants/edit', [
            'tenant' => [
                ...$this->summary($tenant),
                'theme' => $tenant->resolvedTheme(),
                'form_schema' => $tenant->resolvedFormSchema(),
                // Si la base de la empresa no responde (p. ej. una creación que
                // falló a medias), la página igual abre: desde aquí se puede
                // reintentar o eliminar la empresa.
                'stats' => rescue(fn () => $tenant->pqrsStats(), ['total' => 0, 'open' => 0, 'overdue' => 0, 'this_month' => 0]),
                'admins' => rescue(fn () => $tenant->companyAdmins(), []),
            ],
            'plans' => Tenant::PLANS,
            'planColors' => self::planColors(),
            'locales' => Locales::options(),
            'layouts' => TenantDefaults::LAYOUTS,
            'fonts' => collect(TenantDefaults::FONTS)->map(fn ($f, $key) => ['value' => $key, 'label' => $f['label'], 'family' => $f['family'], 'bunny' => $f['bunny']])->values(),
            'fieldTypes' => TenantDefaults::FIELD_TYPES,
            // Pestaña «Formulario»: plazos, niveles de riesgo y plantilla de catálogos.
            'slaUnits' => Sla::unitOptions(),
            'riskLevels' => array_map(fn (array $r) => ['value' => $r['value'], 'label' => $r['label']], RiskLevel::options()),
            'catalogTemplate' => [...Catalogs::healthTemplate(), 'services' => Catalogs::healthPrograms()],
            // Pestaña «Usuarios y sedes». null si la base de la empresa no responde.
            'directory' => rescue(fn () => TenantUserController::inTenant($tenant, fn () => [
                'users' => $companyUsers->list(),
                'sedes' => $companyUsers->sedes(),
                'sedeOptions' => Sede::options(),
                // País de cada sede (festivos para contar los días hábiles).
                'countries' => Sede::countryOptions(),
            ]), null),
            'roles' => UserRole::options(),
            'loginMethods' => LoginMethod::options(),
            'microsoftLogin' => $microsoft->enabled(),
            // Pestaña «Encuesta»: preguntas y enlaces por sede.
            'survey' => TenantSurveyController::editorProps($tenant),
            // Pestaña «Correos y plantillas».
            'messages' => TenantMessageController::editorProps($tenant),
            // Pestaña «Informes»: filtros del informe mensual.
            'reportFilters' => PqrsReport::filterOptions($tenant->resolvedFormSchema()['types'] ?? []),
        ]);
    }

    public function update(UpdateTenantRequest $request, Tenant $tenant): RedirectResponse
    {
        $data = $request->validated();
        $data['locale'] = Locales::normalize($data['locale'] ?? $tenant->portalLocale());

        // Si cambia el idioma, los textos que siguen siendo los de fábrica
        // (título del portal, tipos de solicitud…) pasan al nuevo idioma.
        [$theme, $schema] = TenantDefaults::retranslate(
            $tenant->theme,
            $tenant->form_schema,
            $data['name'],
            $tenant->portalLocale(),
            $data['locale'],
        );

        // Al pasar a un plan con colores propios (Empresarial), los toma.
        if ($data['plan'] !== $tenant->plan) {
            $theme = TenantDefaults::withPlanColors($theme, $data['plan']);
        }

        $tenant->update([
            ...collect($data)->except('domains')->all(),
            'theme' => $theme,
            'form_schema' => $schema,
        ]);

        // Sincronizar dominios
        $tenant->domains()->whereNotIn('domain', $data['domains'])->delete();
        foreach ($data['domains'] as $domain) {
            $tenant->domains()->firstOrCreate(['domain' => $domain]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Datos de la empresa actualizados.']);

        return back();
    }

    /**
     * Colores que trae cada plan, para mostrarlos al elegirlo.
     *
     * @return array<string, list<string>>
     */
    private static function planColors(): array
    {
        return array_map(
            fn (array $theme) => array_values(array_unique([$theme['panel_highlight'], $theme['panel_accent'], '#ffffff'])),
            TenantDefaults::PLAN_THEMES,
        );
    }

    /**
     * Borra de la cola (pendientes y fallidos) los trabajos de una empresa.
     */
    private static function purgeQueuedJobs(string $tenantId): void
    {
        // El id de la empresa solo tiene minúsculas, números y guiones.
        $needle = '%"tenant_id":"'.$tenantId.'"%';

        $queue = config('queue.connections.database');
        DB::connection($queue['connection'] ?? null)->table($queue['table'] ?? 'jobs')
            ->where('payload', 'like', $needle)
            ->delete();

        $failed = config('queue.failed');
        DB::connection($failed['database'] ?? null)->table($failed['table'] ?? 'failed_jobs')
            ->where('payload', 'like', $needle)
            ->delete();
    }

    public function destroy(Request $request, Tenant $tenant): RedirectResponse
    {
        if ($request->input('confirmation') !== $tenant->id) {
            throw ValidationException::withMessages([
                'confirmation' => "Escribe «{$tenant->id}» para confirmar.",
            ]);
        }

        $name = $tenant->name;
        $storageDir = storage_path(config('tenancy.filesystem.suffix_base').$tenant->id);

        // 1. Primero la base de datos: si no se pudiera borrar, la empresa
        //    sigue en el panel y se puede reintentar (no queda una base
        //    huérfana con datos de pacientes).
        $tenant->database()->manager()->deleteDatabase($tenant);

        // 2. El registro y sus dominios (TenantDeleted vuelve a intentar
        //    borrar la base, que ya no existe).
        $tenant->delete();

        // 3. Sus archivos y los correos que tenía en cola (ya no se pueden
        //    enviar y guardan datos de ciudadanos).
        Storage::disk('public')->deleteDirectory("tenants/{$tenant->id}");
        File::deleteDirectory($storageDir);
        self::purgeQueuedJobs($tenant->id);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Empresa «{$name}» eliminada."]);

        return to_route('tenants.index');
    }

    /**
     * @return array<string, mixed>
     */
    protected function summary(Tenant $tenant): array
    {
        $theme = $tenant->resolvedTheme();

        return [
            'id' => $tenant->id,
            'name' => $tenant->name,
            'nit' => $tenant->nit,
            'email' => $tenant->email,
            'phone' => $tenant->phone,
            'status' => $tenant->status,
            'plan' => $tenant->plan,
            'locale' => $tenant->portalLocale(),
            'radicado_prefix' => $tenant->radicado_prefix,
            'database' => $tenant->databaseName(),
            'domains' => $tenant->domains->pluck('domain')->values(),
            'portal_url' => $tenant->portalUrl(),
            'logo_url' => $theme['logo_url'],
            'primary_color' => $theme['primary_color'],
            'layout' => $theme['layout'],
            'created_at' => $tenant->created_at,
        ];
    }
}
