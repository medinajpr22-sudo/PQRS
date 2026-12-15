<?php

use App\Http\Controllers\Auth\MicrosoftLoginController;
use App\Http\Controllers\Central\DashboardController;
use App\Http\Controllers\Central\PqrsController;
use App\Http\Controllers\Central\SuperAdminController;
use App\Http\Controllers\Central\TenantAdminController;
use App\Http\Controllers\Central\TenantController;
use App\Http\Controllers\Central\TenantFormController;
use App\Http\Controllers\Central\TenantMessageController;
use App\Http\Controllers\Central\TenantSedeController;
use App\Http\Controllers\Central\TenantReportController;
use App\Http\Controllers\Central\TenantStatusController;
use App\Http\Controllers\Central\TenantSurveyController;
use App\Http\Controllers\Central\TenantThemeController;
use App\Http\Controllers\Central\TenantUserController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Rutas del panel central (super administrador)
|--------------------------------------------------------------------------
|
| Solo responden en los dominios centrales (CENTRAL_DOMAINS). La ruta "/"
| pertenece al portal de cada empresa; en el dominio central redirige al
| dashboard (ver TenancyServiceProvider).
|
*/

Route::middleware('central')->group(function () {
    // Iniciar sesión con Microsoft (Entra ID). El callback también atiende
    // a las empresas: Microsoft solo vuelve a una URL registrada.
    Route::get('auth/microsoft', [MicrosoftLoginController::class, 'redirect'])
        ->middleware(['guest', 'throttle:microsoft-login'])
        ->name('microsoft.redirect');
    Route::get('auth/microsoft/callback', [MicrosoftLoginController::class, 'callback'])
        ->middleware('throttle:microsoft-login')
        ->name('microsoft.callback');
    // Confirmar la identidad con Microsoft para las zonas protegidas.
    Route::get('auth/microsoft/confirmar', [MicrosoftLoginController::class, 'confirm'])
        ->middleware(['auth', 'throttle:microsoft-login'])
        ->name('microsoft.confirm');

    Route::middleware('auth')->group(function () {
        Route::get('dashboard', DashboardController::class)->name('dashboard');

        Route::get('empresas', [TenantController::class, 'index'])->name('tenants.index');

        // Datos personales de todas las empresas y acceso total a la
        // plataforma: piden confirmar la contraseña (vale por 3 horas). Así,
        // quien se encuentre una sesión abierta no puede borrar una empresa,
        // cambiarle el administrador o descargar los datos de los pacientes.
        Route::middleware(RequirePassword::class)->group(function () {
            Route::get('empresas/crear', [TenantController::class, 'create'])->name('tenants.create');
            Route::post('empresas', [TenantController::class, 'store'])->name('tenants.store');
            Route::get('empresas/{tenant}/editar', [TenantController::class, 'edit'])->name('tenants.edit');
            Route::put('empresas/{tenant}', [TenantController::class, 'update'])->name('tenants.update');
            Route::delete('empresas/{tenant}', [TenantController::class, 'destroy'])->name('tenants.destroy');

            Route::post('empresas/{tenant}/diseno', [TenantThemeController::class, 'update'])->name('tenants.theme.update');
            Route::put('empresas/{tenant}/formulario', [TenantFormController::class, 'update'])->name('tenants.form.update');
            Route::put('empresas/{tenant}/encuesta', [TenantSurveyController::class, 'update'])->name('tenants.survey.update');
            // Correo de «solicitud recibida» y plantillas de respuesta rápida.
            Route::put('empresas/{tenant}/correos', [TenantMessageController::class, 'update'])->name('tenants.messages.update');
            // Informe mensual FO-127 de la empresa.
            Route::get('empresas/{tenant}/informes/fo-127', [TenantReportController::class, 'download'])->name('tenants.reports.fo127');
            Route::patch('empresas/{tenant}/estado', [TenantStatusController::class, 'update'])->name('tenants.status.update');
            Route::put('empresas/{tenant}/administradores/{admin}', [TenantAdminController::class, 'update'])
                ->whereNumber('admin')
                ->name('tenants.admins.update');

            // Usuarios (administradores y agentes) y sedes de la empresa.
            Route::post('empresas/{tenant}/usuarios', [TenantUserController::class, 'store'])->name('tenants.users.store');
            Route::put('empresas/{tenant}/usuarios/{user}', [TenantUserController::class, 'update'])
                ->whereNumber('user')
                ->name('tenants.users.update');
            Route::post('empresas/{tenant}/sedes', [TenantSedeController::class, 'store'])->name('tenants.sedes.store');
            Route::put('empresas/{tenant}/sedes/{sede}', [TenantSedeController::class, 'update'])
                ->whereNumber('sede')
                ->name('tenants.sedes.update');

            // PQRSF de todas las empresas: ver, descargar en Excel y eliminar.
            Route::get('pqrs', [PqrsController::class, 'index'])->name('pqrs.index');
            Route::get('pqrs/exportar', [PqrsController::class, 'export'])->name('pqrs.export');
            Route::delete('pqrs', [PqrsController::class, 'destroy'])->name('pqrs.destroy');

            Route::get('super-administradores', [SuperAdminController::class, 'index'])->name('super-admins.index');
            Route::post('super-administradores', [SuperAdminController::class, 'store'])->name('super-admins.store');
            Route::put('super-administradores/{superAdmin}', [SuperAdminController::class, 'update'])
                ->whereNumber('superAdmin')
                ->name('super-admins.update');
            Route::delete('super-administradores/{superAdmin}', [SuperAdminController::class, 'destroy'])
                ->whereNumber('superAdmin')
                ->name('super-admins.destroy');
        });
    });

    require __DIR__.'/settings.php';
});
