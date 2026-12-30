<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Support\HealthSetup;
use Illuminate\Console\Command;
use Stancl\Tenancy\Database\Models\Domain;

/**
 * Aplica a una empresa la configuración maestra PQRS-F de las unidades
 * renales (ver App\Support\HealthSetup): sedes, plazos, niveles de riesgo,
 * áreas, motivos, atributos de calidad, EPS, programas y las preguntas de la
 * encuesta de satisfacción.
 *
 *   php artisan pqrs:configurar-salud nefrouros
 *   php artisan pqrs:configurar-salud nefrouros --recalcular   (también los plazos de las abiertas)
 *   php artisan pqrs:configurar-salud nefrouros --solo-sedes --quitar-otras
 *
 * Se puede correr varias veces: no duplica sedes, y solo quita las que no
 * están en la lista si se pide con --quitar-otras.
 */
class HealthSetupCommand extends Command
{
    protected $signature = 'pqrs:configurar-salud
        {empresa : Id de la empresa (o su subdominio o dominio)}
        {--recalcular : Recalcula el vencimiento de las PQRSF abiertas con la nueva matriz de tiempos}
        {--solo-sedes : Solo crea y renombra las sedes; no toca plazos, catálogos ni encuesta}
        {--quitar-otras : Borra las sedes que no están en la lista (las que tienen solicitudes o encuestas solo se desactivan)}
        {--force : No pide confirmación}';

    protected $description = 'Carga la configuración maestra PQRS-F (sedes, EPS, plazos, catálogos y encuesta) en una empresa';

    public function handle(): int
    {
        if (tenancy()->initialized) {
            tenancy()->end();
        }

        $tenant = $this->findTenant((string) $this->argument('empresa'));

        if ($tenant === null) {
            $this->error('No encontré la empresa «'.$this->argument('empresa').'». Usa su id (panel central → Empresas) o su subdominio.');

            return self::FAILURE;
        }

        $recalculate = (bool) $this->option('recalcular');
        $onlySedes = (bool) $this->option('solo-sedes');
        $prune = (bool) $this->option('quitar-otras');

        if ($onlySedes && $recalculate) {
            $this->error('--recalcular no se usa con --solo-sedes.');

            return self::FAILURE;
        }

        $this->line("Empresa: <info>{$tenant->name}</info> ({$tenant->id})");

        if (! $onlySedes) {
            $this->line('Se van a reemplazar los plazos, los catálogos (áreas, motivos, atributos, EPS), los programas y las preguntas base de la encuesta'
                .($recalculate ? ', y se recalculan los vencimientos de las PQRSF abiertas.' : '.'));
        }

        $this->line('Las sedes quedan como en la lista: se crean las que falten y se renombran las que ya existen'
            .($prune ? '; las que no están en la lista se borran (o se desactivan, si tienen solicitudes o encuestas).' : '.'));

        if (! $this->option('force') && ! $this->confirm('¿Continuar?', true)) {
            return self::FAILURE;
        }

        $report = $onlySedes
            ? ['sedes' => $tenant->run(fn () => HealthSetup::syncSedes($prune)), 'recalculated' => null]
            : HealthSetup::apply($tenant, $recalculate, $prune);
        $sedes = $report['sedes'];

        $this->newLine();

        if (! $onlySedes) {
            $this->info('Formulario: niveles de riesgo activos, plazos por tipo y por riesgo, catálogos y '.count($tenant->resolvedFormSchema()['services']).' programas.');
            $this->info('Encuesta de satisfacción: preguntas del formato institucional.');
        }

        $this->info('Sedes nuevas: '.count($sedes['created']).'; actualizadas (nombre, ciudad o país): '.count($sedes['updated']).'.');

        if ($sedes['inactive'] !== []) {
            $this->warn('Están en la lista pero desactivadas (no se tocaron): '.implode(', ', $sedes['inactive']).'.');
        }

        if ($sedes['deleted'] !== []) {
            $this->info('Borradas (no estaban en la lista): '.implode(', ', $sedes['deleted']).'.');
        }

        if ($sedes['deactivated'] !== []) {
            $this->warn('Desactivadas (no están en la lista, pero tienen solicitudes o encuestas): '.implode(', ', $sedes['deactivated']).'.');
        }

        if ($sedes['others'] !== []) {
            $this->warn('No están en la lista maestra (no se tocaron): '.implode(', ', $sedes['others']).'.');
        }

        if ($report['recalculated'] !== null) {
            $this->info("PQRSF abiertas con nuevo vencimiento: {$report['recalculated']}.");
        }

        $this->newLine();
        $this->line('Falta asignar los responsables: panel central → la empresa → Usuarios (cada usuario con sus sedes).');

        return self::SUCCESS;
    }

    private function findTenant(string $value): ?Tenant
    {
        $value = trim($value);

        if ($value === '') {
            return null;
        }

        $tenant = Tenant::find($value);

        if ($tenant instanceof Tenant) {
            return $tenant;
        }

        $domain = Domain::query()
            ->whereIn('domain', [mb_strtolower($value), Tenant::subdomainToDomain(mb_strtolower($value))])
            ->first();

        $tenant = $domain !== null ? Tenant::find($domain->tenant_id) : null;

        return $tenant instanceof Tenant ? $tenant : null;
    }
}
