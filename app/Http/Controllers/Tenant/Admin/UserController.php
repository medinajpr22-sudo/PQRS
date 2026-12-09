<?php

namespace App\Http\Controllers\Tenant\Admin;

use App\Enums\LoginMethod;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\CompanyUsers;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Gestión de usuarios de la empresa (solo el administrador de empresa).
 *
 * Los agentes solo ven las PQRSF de las sedes que se les asignan aquí; el
 * administrador puede cambiarlas en cualquier momento. Las reglas viven en
 * CompanyUsers, que también usa el super administrador desde el panel central.
 *
 * Los usuarios no se borran: se desactivan, para conservar quién hizo
 * cada actuación en el historial de las PQRSF.
 */
class UserController extends Controller
{
    public function index(Request $request, CompanyUsers $users): Response
    {
        return Inertia::render('tenant/admin/users/index', [
            'users' => $users->list($request->user()->id),
            'roles' => UserRole::options(),
            'sedes' => SedeController::options(),
            'loginMethods' => LoginMethod::options(),
            'microsoftLogin' => app(\App\Services\MicrosoftLogin::class)->enabled(),
        ]);
    }

    public function store(Request $request, CompanyUsers $users): RedirectResponse
    {
        CompanyUsers::normalizeEmail($request);

        $data = $request->validate(CompanyUsers::rules(), [], CompanyUsers::attributes());

        $user = $users->create($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Usuario {$user->name} creado."]);

        return back();
    }

    public function update(Request $request, User $user, CompanyUsers $users): RedirectResponse
    {
        CompanyUsers::normalizeEmail($request);

        $data = $request->validate(CompanyUsers::rules($user), [], CompanyUsers::attributes());

        $released = $users->update($user, $data, $request->user(), $request->session()->getId());

        Inertia::flash('toast', ['type' => 'success', 'message' => CompanyUsers::updatedMessage($user, $released)]);

        return back();
    }
}
