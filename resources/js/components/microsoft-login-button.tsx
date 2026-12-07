/**
 * Botón «Iniciar sesión con Microsoft» (Entra ID). Es un enlace normal (no
 * de Inertia): el navegador debe ir a la página de Microsoft.
 */
export function MicrosoftLoginButton({ href }: { href: string }) {
    return (
        <div className="grid gap-4">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />o
                <span className="h-px flex-1 bg-border" />
            </div>
            <a
                href={href}
                className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#8c8c8c] bg-white px-4 text-[15px] font-semibold text-[#5e5e5e] shadow-sm transition-colors hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
                <svg
                    aria-hidden="true"
                    viewBox="0 0 21 21"
                    className="size-5 shrink-0"
                >
                    <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                    <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                    <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                    <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                </svg>
                Iniciar sesión con Microsoft
            </a>
        </div>
    );
}
