<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * El portal público de cada empresa se muestra en el idioma de la empresa
 * (validaciones, fechas y textos). El panel administrativo (/admin) sigue
 * en el idioma de la aplicación (español).
 */
class SetTenantLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = tenant();

        if ($tenant instanceof Tenant && ! $request->is('admin', 'admin/*')) {
            app()->setLocale($tenant->portalLocale());
        }

        return $next($request);
    }
}
