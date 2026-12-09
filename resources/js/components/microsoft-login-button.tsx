import type { ReactNode } from 'react';

/**
 * Botón «Continuar con Microsoft» (Entra ID). Es un enlace normal (no de
 * Inertia): el navegador debe ir a la página de Microsoft.
 */
export function MicrosoftLoginButton({ href }: { href: string }) {
    return (
        <a
            href={href}
            className="group flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-(--panel) px-4 text-[15px] font-semibold text-(--panel-fg) shadow-md ring-1 ring-black/5 transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.99]"
        >
            <span className="flex size-7 items-center justify-center rounded-md bg-white shadow-sm">
                <svg aria-hidden="true" viewBox="0 0 21 21" className="size-4">
                    <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                    <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                    <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                    <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                </svg>
            </span>
            Continuar con Microsoft
        </a>
    );
}

/** Separador con texto («o con correo y contraseña»). */
export function AuthDivider({ children }: { children: ReactNode }) {
    return (
        <div className="my-6 flex items-center gap-3 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            <span className="h-px flex-1 bg-border" />
            {children}
            <span className="h-px flex-1 bg-border" />
        </div>
    );
}
