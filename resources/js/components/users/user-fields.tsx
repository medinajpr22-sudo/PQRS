import { KeyRound, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { cn } from '@/lib/utils';
import type {
    LoginMethod,
    LoginMethodOption,
    RoleOption,
    SedeOption,
    StaffUser,
} from '@/types';

/** Logo de Microsoft (cuatro cuadros). */
export function MicrosoftMark({ className }: { className?: string }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 21 21" className={className}>
            <rect x="1" y="1" width="9" height="9" fill="#f25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
            <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
        </svg>
    );
}

/** Íconos de cómo entra un usuario (contraseña / Microsoft). */
export function LoginMethodIcons({ method }: { method?: LoginMethod }) {
    const value = method ?? 'both';

    return (
        <span className="inline-flex items-center gap-1.5">
            {value !== 'microsoft' && (
                <span
                    title="Contraseña"
                    className="flex size-6 items-center justify-center rounded-md border bg-card"
                >
                    <KeyRound className="size-3.5 text-muted-foreground" />
                </span>
            )}
            {value !== 'password' && (
                <span
                    title="Microsoft"
                    className="flex size-6 items-center justify-center rounded-md border bg-card"
                >
                    <MicrosoftMark className="size-3.5" />
                </span>
            )}
        </span>
    );
}

/**
 * Campos del formulario de usuario de una empresa. Los usan el panel de la
 * empresa (Usuarios) y el panel central (pestaña «Usuarios y sedes»).
 */
export function UserFields({
    roles,
    sedes,
    loginMethods,
    microsoftLogin = false,
    errors,
    user,
    noSedesHint = 'Primero crea las sedes de la empresa en «Sedes».',
}: {
    roles: RoleOption[];
    sedes: SedeOption[];
    loginMethods: LoginMethodOption[];
    /** ¿Está activo el inicio con Microsoft en la plataforma? */
    microsoftLogin?: boolean;
    errors: Partial<Record<string, string>>;
    /** Sin usuario: formulario de creación. */
    user?: StaffUser;
    noSedesHint?: string;
}) {
    const [role, setRole] = useState(user?.role ?? 'agente');
    const [method, setMethod] = useState<LoginMethod>(
        user?.login_method ?? 'both',
    );
    const creating = user === undefined;
    const isMe = user?.is_me ?? false;
    const userSedes = new Set(user?.sedes.map((s) => s.id) ?? []);
    const sedeError = Object.entries(errors).find(([k]) =>
        k.startsWith('sedes'),
    )?.[1];

    return (
        <>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor="user-name">Nombre completo</Label>
                    <Input
                        id="user-name"
                        name="name"
                        required
                        defaultValue={user?.name}
                    />
                    <InputError message={errors.name} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="user-email">Correo electrónico</Label>
                    <Input
                        id="user-email"
                        name="email"
                        type="email"
                        required
                        defaultValue={user?.email}
                    />
                    <InputError message={errors.email} />
                </div>
            </div>

            <div className="grid gap-2">
                <Label htmlFor="user-role">Rol</Label>
                <NativeSelect
                    id="user-role"
                    name="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                    disabled={isMe}
                >
                    {roles.map((r) => (
                        <option key={r.value} value={r.value}>
                            {r.label}
                        </option>
                    ))}
                </NativeSelect>
                {isMe && <input type="hidden" name="role" value={role} />}
                <p className="text-xs text-muted-foreground">
                    {roles.find((r) => r.value === role)?.description}
                </p>
                <InputError message={errors.role} />
            </div>

            {role === 'agente' && (
                <fieldset className="grid gap-2">
                    <legend className="mb-2 text-sm font-medium">
                        Sedes que atiende
                    </legend>
                    {sedes.length === 0 ? (
                        <p className="text-xs text-amber-600">{noSedesHint}</p>
                    ) : (
                        <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
                            {sedes.map((s) => (
                                <label
                                    key={s.value}
                                    className="flex items-center gap-2 text-sm"
                                >
                                    <input
                                        type="checkbox"
                                        name="sedes[]"
                                        value={s.value}
                                        defaultChecked={userSedes.has(s.value)}
                                        className="size-4"
                                    />
                                    {s.label}
                                </label>
                            ))}
                        </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                        Solo verá y gestionará las PQRSF de estas sedes.
                    </p>
                    <InputError message={sedeError} />
                </fieldset>
            )}

            <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">
                    Forma de ingreso
                </legend>
                <div className="grid gap-2 sm:grid-cols-3">
                    {loginMethods.map((m) => (
                        <label
                            key={m.value}
                            className={cn(
                                'flex cursor-pointer flex-col gap-1 rounded-xl border p-3 text-sm transition-colors',
                                method === m.value
                                    ? 'border-foreground bg-muted/60'
                                    : 'hover:bg-muted/40',
                                isMe && 'cursor-not-allowed opacity-60',
                            )}
                        >
                            <span className="flex items-center gap-2 font-semibold">
                                <input
                                    type="radio"
                                    name={isMe ? undefined : 'login_method'}
                                    value={m.value}
                                    checked={method === m.value}
                                    onChange={() => setMethod(m.value)}
                                    disabled={isMe}
                                    className="size-4"
                                />
                                {m.label}
                            </span>
                            <LoginMethodIcons method={m.value} />
                        </label>
                    ))}
                </div>
                {isMe && (
                    <input type="hidden" name="login_method" value={method} />
                )}
                <p className="text-xs text-muted-foreground">
                    {loginMethods.find((m) => m.value === method)?.description}
                </p>
                {method !== 'password' && !microsoftLogin && (
                    <p className="flex items-start gap-1.5 text-xs text-amber-600">
                        <ShieldCheck className="mt-px size-3.5 shrink-0" />
                        El inicio con Microsoft no está activo en la plataforma
                        (MICROSOFT_LOGIN_ENABLED). Mientras tanto, este usuario
                        {method === 'microsoft'
                            ? ' no podrá entrar.'
                            : ' solo podrá entrar con contraseña.'}
                    </p>
                )}
                {method !== 'password' && (
                    <p className="text-xs text-muted-foreground">
                        Con Microsoft entra la cuenta de trabajo cuyo correo
                        sea exactamente el de arriba.
                    </p>
                )}
                <InputError message={errors.login_method} />
            </fieldset>

            {method !== 'microsoft' ? (
                <div className="grid gap-2">
                    <Label htmlFor="user-password">
                        {creating
                            ? 'Contraseña inicial'
                            : user?.login_method === 'microsoft'
                              ? 'Contraseña'
                              : 'Nueva contraseña (opcional)'}
                    </Label>
                    <PasswordInput
                        id="user-password"
                        name="password"
                        // Si antes solo entraba con Microsoft, su contraseña
                        // es aleatoria: hay que darle una.
                        required={
                            creating || user?.login_method === 'microsoft'
                        }
                        autoComplete="new-password"
                        placeholder={
                            creating || user?.login_method === 'microsoft'
                                ? undefined
                                : 'Déjala vacía para no cambiarla'
                        }
                    />
                    {creating && (
                        <p className="text-xs text-muted-foreground">
                            Compártela con el usuario por un medio seguro.
                        </p>
                    )}
                    <InputError message={errors.password} />
                </div>
            ) : (
                <InputError message={errors.password} />
            )}

            {!creating && (
                <div className="grid gap-2">
                    <Label htmlFor="user-is-active">Estado</Label>
                    <NativeSelect
                        id="user-is-active"
                        name={isMe ? undefined : 'is_active'}
                        defaultValue={user.is_active ? '1' : '0'}
                        disabled={isMe}
                    >
                        <option value="1">Activo</option>
                        <option value="0">Inactivo: no puede entrar</option>
                    </NativeSelect>
                    {isMe && <input type="hidden" name="is_active" value="1" />}
                    <InputError message={errors.is_active} />
                </div>
            )}
        </>
    );
}
