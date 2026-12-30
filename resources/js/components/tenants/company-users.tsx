import { Form } from '@inertiajs/react';
import {
    Building2,
    Check,
    MapPin,
    Pencil,
    Plus,
    Search,
    UserPlus,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import TenantSedeController from '@/actions/App/Http/Controllers/Central/TenantSedeController';
import TenantUserController from '@/actions/App/Http/Controllers/Central/TenantUserController';
import InputError from '@/components/input-error';
import { SedeCodeField } from '@/components/sede-code-field';
import { LoginMethodIcons, UserFields } from '@/components/users/user-fields';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { useInitials } from '@/hooks/use-initials';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    LoginMethodOption,
    RoleOption,
    SedeOption,
    SedeRow,
    StaffUser,
} from '@/types';

export type CompanyDirectory = {
    users: StaffUser[];
    sedes: SedeRow[];
    sedeOptions: SedeOption[];
    /** Países de las sedes (Colombia, República Dominicana…). */
    countries?: { value: string; label: string }[];
};

/**
 * Pestaña «Usuarios y sedes» del panel central: el super administrador crea
 * y edita los usuarios de la empresa (rol, sedes, forma de ingreso, estado)
 * y sus sedes. Las mismas reglas del panel de la empresa se aplican en el
 * servidor (nunca queda sin administrador activo, etc.).
 */
export function CompanyUsers({
    tenantId,
    directory,
    roles,
    loginMethods,
    microsoftLogin,
}: {
    tenantId: string;
    directory: CompanyDirectory | null;
    roles: RoleOption[];
    loginMethods: LoginMethodOption[];
    microsoftLogin: boolean;
}) {
    if (directory === null) {
        return (
            <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    No se pudo leer la base de datos de esta empresa. Revisa que
                    exista y que sus migraciones estén al día (
                    <span className="font-mono">php artisan tenants:migrate</span>
                    ).
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <UsersCard
                tenantId={tenantId}
                users={directory.users}
                sedes={directory.sedeOptions}
                roles={roles}
                loginMethods={loginMethods}
                microsoftLogin={microsoftLogin}
            />
            <SedesCard
                tenantId={tenantId}
                sedes={directory.sedes}
                countries={directory.countries ?? []}
            />
        </div>
    );
}

function UsersCard({
    tenantId,
    users,
    sedes,
    roles,
    loginMethods,
    microsoftLogin,
}: {
    tenantId: string;
    users: StaffUser[];
    sedes: SedeOption[];
    roles: RoleOption[];
    loginMethods: LoginMethodOption[];
    microsoftLogin: boolean;
}) {
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState<StaffUser | null>(null);
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('');
    const getInitials = useInitials();

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();

        return users.filter(
            (u) =>
                (term === '' ||
                    u.name.toLowerCase().includes(term) ||
                    u.email.toLowerCase().includes(term)) &&
                (role === '' || u.role === role),
        );
    }, [users, search, role]);

    const activeAdmins = users.filter(
        (u) => u.role === 'admin' && u.is_active,
    ).length;

    return (
        <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="flex flex-col gap-4 border-b py-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                    <CardTitle className="flex items-center gap-2">
                        <Users className="size-4" />
                        Usuarios de la empresa
                    </CardTitle>
                    <CardDescription>
                        Administradores y agentes que entran al panel de la
                        empresa. {users.length}{' '}
                        {users.length === 1 ? 'usuario' : 'usuarios'} ·{' '}
                        {activeAdmins}{' '}
                        {activeAdmins === 1
                            ? 'administrador activo'
                            : 'administradores activos'}
                        .
                    </CardDescription>
                </div>
                <Button onClick={() => setCreating(true)} className="shrink-0">
                    <UserPlus />
                    Nuevo usuario
                </Button>
            </CardHeader>

            <div className="flex flex-col gap-3 border-b px-6 py-4 sm:flex-row">
                <div className="relative sm:flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar por nombre o correo"
                        aria-label="Buscar usuarios"
                        className="pl-9"
                    />
                </div>
                <NativeSelect
                    aria-label="Rol"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="sm:w-52"
                >
                    <option value="">Todos los roles</option>
                    {roles.map((r) => (
                        <option key={r.value} value={r.value}>
                            {r.label}
                        </option>
                    ))}
                </NativeSelect>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="border-b text-left text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
                        <tr>
                            <th className="px-6 py-3 font-bold">Usuario</th>
                            <th className="px-4 py-3 font-bold">Rol</th>
                            <th className="px-4 py-3 font-bold">Sedes</th>
                            <th className="px-4 py-3 font-bold">Ingreso</th>
                            <th className="px-4 py-3 font-bold">Estado</th>
                            <th className="px-4 py-3 font-bold">
                                Último acceso
                            </th>
                            <th className="px-6 py-3" />
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {visible.length === 0 && (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="px-6 py-10 text-center text-muted-foreground"
                                >
                                    {users.length === 0
                                        ? 'Esta empresa aún no tiene usuarios.'
                                        : 'Ningún usuario coincide con la búsqueda.'}
                                </td>
                            </tr>
                        )}
                        {visible.map((u) => (
                            <tr
                                key={u.id}
                                className={cn(!u.is_active && 'opacity-60')}
                            >
                                <td className="px-6 py-3">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                                            {getInitials(u.name)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">
                                                {u.name}
                                            </p>
                                            <p className="truncate text-muted-foreground">
                                                {u.email}
                                            </p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    <span
                                        className={cn(
                                            'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                                            u.role === 'admin' &&
                                                'border-primary/50 text-primary',
                                        )}
                                    >
                                        {u.role_label}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    {u.role === 'admin' ? (
                                        <span className="text-muted-foreground">
                                            Todas
                                        </span>
                                    ) : u.sedes.length > 0 ? (
                                        <div className="flex max-w-56 flex-wrap gap-1">
                                            {u.sedes.map((s) => (
                                                <span
                                                    key={s.id}
                                                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"
                                                >
                                                    <MapPin className="size-3" />
                                                    {s.name}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="text-xs text-amber-600">
                                            Sin sedes
                                        </span>
                                    )}
                                </td>
                                <td className="px-4 py-3">
                                    <LoginMethodIcons method={u.login_method} />
                                </td>
                                <td className="px-4 py-3">
                                    {u.is_active ? (
                                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                            <Check className="size-3" />
                                            Activo
                                        </span>
                                    ) : (
                                        <span className="text-xs font-semibold text-muted-foreground">
                                            Inactivo
                                        </span>
                                    )}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                                    {formatRelative(u.last_login_at)}
                                </td>
                                <td className="px-6 py-3 text-right">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setEditing(u)}
                                    >
                                        <Pencil />
                                        Editar
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Dialog open={creating} onOpenChange={setCreating}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    <DialogTitle>Nuevo usuario</DialogTitle>
                    <DialogDescription>
                        Podrá entrar al panel de la empresa con el rol y la
                        forma de ingreso que elijas.
                    </DialogDescription>
                    <Form
                        {...TenantUserController.store.form(tenantId)}
                        options={{ preserveScroll: true }}
                        resetOnSuccess
                        onSuccess={() => setCreating(false)}
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <UserFields
                                    roles={roles}
                                    sedes={sedes}
                                    loginMethods={loginMethods}
                                    microsoftLogin={microsoftLogin}
                                    errors={errors}
                                    noSedesHint="Primero crea las sedes en el recuadro «Sedes»."
                                />
                                <DialogFooter className="gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => setCreating(false)}
                                    >
                                        Cancelar
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing && <Spinner />}
                                        Crear usuario
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && setEditing(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    {editing && (
                        <>
                            <DialogTitle>Editar usuario</DialogTitle>
                            <DialogDescription>
                                Si lo desactivas, cambias su contraseña o le
                                quitas el ingreso con contraseña, se cierran sus
                                sesiones abiertas.
                            </DialogDescription>
                            <Form
                                key={editing.id}
                                {...TenantUserController.update.form({
                                    tenant: tenantId,
                                    user: editing.id,
                                })}
                                options={{ preserveScroll: true }}
                                onSuccess={() => setEditing(null)}
                                className="space-y-4"
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <UserFields
                                            roles={roles}
                                            sedes={sedes}
                                            loginMethods={loginMethods}
                                            microsoftLogin={microsoftLogin}
                                            errors={errors}
                                            user={editing}
                                            noSedesHint="Primero crea las sedes en el recuadro «Sedes»."
                                        />
                                        <DialogFooter className="gap-2">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={() => setEditing(null)}
                                            >
                                                Cancelar
                                            </Button>
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                            >
                                                {processing && <Spinner />}
                                                Guardar cambios
                                            </Button>
                                        </DialogFooter>
                                    </>
                                )}
                            </Form>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </Card>
    );
}

function SedesCard({
    tenantId,
    sedes,
    countries,
}: {
    tenantId: string;
    sedes: SedeRow[];
    countries: { value: string; label: string }[];
}) {
    const [editing, setEditing] = useState<SedeRow | null>(null);
    const countryLabel = (code: string) =>
        countries.find((c) => c.value === code)?.label ?? code;

    return (
        <Card className="h-fit gap-0 py-0">
            <CardHeader className="border-b py-5">
                <CardTitle className="flex items-center gap-2">
                    <Building2 className="size-4" />
                    Sedes
                </CardTitle>
                <CardDescription>
                    Los agentes solo ven las PQRSF de sus sedes. Una sede
                    inactiva deja de salir en el formulario público.
                </CardDescription>
            </CardHeader>

            <Form
                {...TenantSedeController.store.form(tenantId)}
                options={{ preserveScroll: true }}
                resetOnSuccess
                className="border-b px-6 py-4"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="flex gap-2">
                            <Input
                                name="name"
                                required
                                maxLength={120}
                                placeholder="Nombre de la nueva sede"
                                aria-label="Nombre de la nueva sede"
                            />
                            <Input
                                name="code"
                                maxLength={10}
                                placeholder="Código"
                                aria-label="Código de la sede (opcional)"
                                className="w-24 uppercase"
                                autoComplete="off"
                            />
                            <Button
                                type="submit"
                                variant="outline"
                                disabled={processing}
                                aria-label="Crear sede"
                            >
                                {processing ? <Spinner /> : <Plus />}
                            </Button>
                        </div>
                        <Input
                            name="city"
                            maxLength={80}
                            placeholder="Ciudad"
                            aria-label="Ciudad de la sede"
                            className="mt-2"
                            autoComplete="off"
                        />
                        <InputError message={errors.name} className="mt-2" />
                        <InputError message={errors.city} className="mt-2" />
                        <InputError message={errors.code} className="mt-2" />
                    </>
                )}
            </Form>

            <ul className="divide-y">
                {sedes.length === 0 && (
                    <li className="px-6 py-8 text-center text-sm text-muted-foreground">
                        Aún no hay sedes.
                    </li>
                )}
                {sedes.map((s) => (
                    <li
                        key={s.id}
                        className="flex items-center justify-between gap-3 px-6 py-3"
                    >
                        <div className="min-w-0">
                            <p
                                className={cn(
                                    'truncate text-sm font-semibold',
                                    !s.is_active && 'text-muted-foreground',
                                )}
                            >
                                {s.name}
                                {s.code && (
                                    <span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">
                                        {s.code}
                                    </span>
                                )}
                                {!s.is_active && (
                                    <span className="font-normal">
                                        {' '}
                                        (inactiva)
                                    </span>
                                )}
                                {s.country && s.country !== 'CO' && (
                                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                        · {countryLabel(s.country)}
                                    </span>
                                )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {s.city ?? 'Sin ciudad'} · {s.agents_count}{' '}
                                {s.agents_count === 1 ? 'agente' : 'agentes'} ·{' '}
                                {s.open_pqrs_count} abiertas de{' '}
                                {s.total_pqrs_count}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Editar ${s.name}`}
                            onClick={() => setEditing(s)}
                        >
                            <Pencil />
                        </Button>
                    </li>
                ))}
            </ul>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && setEditing(null)}
            >
                <DialogContent>
                    {editing && (
                        <>
                            <DialogTitle>Editar sede</DialogTitle>
                            <DialogDescription>
                                Las sedes no se borran: al desactivarla se
                                conservan sus PQRSF y sus agentes.
                            </DialogDescription>
                            <Form
                                key={editing.id}
                                {...TenantSedeController.update.form({
                                    tenant: tenantId,
                                    sede: editing.id,
                                })}
                                options={{ preserveScroll: true }}
                                onSuccess={() => setEditing(null)}
                                className="space-y-4"
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label htmlFor="sede-name">
                                                Nombre
                                            </Label>
                                            <Input
                                                id="sede-name"
                                                name="name"
                                                required
                                                maxLength={120}
                                                defaultValue={editing.name}
                                            />
                                            <InputError message={errors.name} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="sede-city">
                                                Ciudad
                                            </Label>
                                            <Input
                                                id="sede-city"
                                                name="city"
                                                maxLength={80}
                                                defaultValue={
                                                    editing.city ?? ''
                                                }
                                            />
                                            <p className="text-xs text-muted-foreground">
                                                En el portal se elige primero
                                                la ciudad y luego la sede.
                                            </p>
                                            <InputError message={errors.city} />
                                        </div>
                                        <SedeCodeField
                                            id="sede-code"
                                            defaultValue={editing.code}
                                            error={errors.code}
                                        />
                                        {countries.length > 1 && (
                                            <div className="grid gap-2">
                                                <Label htmlFor="sede-country">
                                                    País
                                                </Label>
                                                <NativeSelect
                                                    id="sede-country"
                                                    name="country"
                                                    defaultValue={
                                                        editing.country ?? 'CO'
                                                    }
                                                >
                                                    {countries.map((c) => (
                                                        <option
                                                            key={c.value}
                                                            value={c.value}
                                                        >
                                                            {c.label}
                                                        </option>
                                                    ))}
                                                </NativeSelect>
                                                <p className="text-xs text-muted-foreground">
                                                    Los días hábiles de sus
                                                    PQRSF se cuentan sin los
                                                    festivos de este país.
                                                </p>
                                                <InputError
                                                    message={errors.country}
                                                />
                                            </div>
                                        )}
                                        <div className="grid gap-2">
                                            <Label htmlFor="sede-active">
                                                Estado
                                            </Label>
                                            <NativeSelect
                                                id="sede-active"
                                                name="is_active"
                                                defaultValue={
                                                    editing.is_active
                                                        ? '1'
                                                        : '0'
                                                }
                                            >
                                                <option value="1">Activa</option>
                                                <option value="0">
                                                    Inactiva
                                                </option>
                                            </NativeSelect>
                                            <InputError
                                                message={errors.is_active}
                                            />
                                        </div>
                                        <DialogFooter className="gap-2">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={() => setEditing(null)}
                                            >
                                                Cancelar
                                            </Button>
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                            >
                                                {processing && <Spinner />}
                                                Guardar
                                            </Button>
                                        </DialogFooter>
                                    </>
                                )}
                            </Form>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </Card>
    );
}
