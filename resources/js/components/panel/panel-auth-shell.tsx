import { BellRing, CalendarClock, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

/** Imagen de la marca para la pantalla de inicio de sesión (public/images). */
const IMAGE = {
    webp: '/images/login-momentum.webp',
    jpg: '/images/login-momentum.jpg',
    mobile: '/images/login-momentum-m.webp',
};

const FEATURES = [
    { icon: CalendarClock, text: 'Plazos legales al día' },
    { icon: BellRing, text: 'Avisos por correo' },
    { icon: ShieldCheck, text: 'Datos protegidos' },
];

/**
 * Pantalla de inicio de sesión de los paneles, a pantalla partida: a la
 * izquierda la imagen de la marca con un mensaje; a la derecha el
 * formulario. En celulares la imagen queda como una franja arriba.
 *
 * El lado del formulario sigue el modo claro u oscuro.
 */
export function PanelAuthShell({
    brand,
    title,
    description,
    heading = 'Portal PQRSF',
    tagline = 'Peticiones, quejas, reclamos, sugerencias y felicitaciones en un solo lugar, con sus plazos bajo control.',
    imageUrl,
    children,
}: {
    brand: ReactNode;
    title?: string;
    description?: string;
    /** Título grande sobre la imagen (p. ej. el nombre de la empresa). */
    heading?: string;
    tagline?: string;
    /** Fondo propio de la empresa; si no hay, la imagen de la plataforma. */
    imageUrl?: string | null;
    children: ReactNode;
}) {
    return (
        <div className="grid min-h-svh bg-background text-foreground lg:grid-cols-[minmax(0,1.15fr)_minmax(28rem,1fr)]">
            {/* Imagen de la marca (escritorio) */}
            <aside className="relative hidden overflow-hidden bg-[#5c0d0d] lg:block">
                {imageUrl ? (
                    <img
                        src={imageUrl}
                        alt=""
                        className="absolute inset-0 size-full object-cover object-[0%_20%] motion-safe:animate-[login-zoom_18s_ease-out_both]"
                    />
                ) : (
                    <picture>
                        <source srcSet={IMAGE.webp} type="image/webp" />
                        <img
                            src={IMAGE.jpg}
                            alt=""
                            className="absolute inset-0 size-full object-cover object-[0%_20%] motion-safe:animate-[login-zoom_18s_ease-out_both]"
                        />
                    </picture>
                )}
                <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                />

                <div className="absolute inset-x-0 bottom-0 p-10 text-white xl:p-14 motion-safe:animate-[login-rise_0.8s_ease-out_both]">
                    <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.2em] uppercase backdrop-blur">
                        PQRSF
                    </span>
                    <h2 className="mt-4 max-w-xl text-4xl leading-tight font-bold tracking-tight text-balance xl:text-5xl">
                        {heading}
                    </h2>
                    <p className="mt-3 max-w-lg text-base text-white/80 xl:text-lg">
                        {tagline}
                    </p>
                    <ul className="mt-8 flex flex-wrap gap-2">
                        {FEATURES.map(({ icon: Icon, text }) => (
                            <li
                                key={text}
                                className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm text-white/90 ring-1 ring-white/15 backdrop-blur"
                            >
                                <Icon className="size-4 text-white/70" />
                                {text}
                            </li>
                        ))}
                    </ul>
                </div>
            </aside>

            {/* Formulario */}
            <main className="flex min-h-svh flex-col">
                {/* Franja con la imagen (celulares y tabletas) */}
                <div className="relative h-40 shrink-0 overflow-hidden bg-[#5c0d0d] sm:h-52 lg:hidden">
                    <img
                        src={imageUrl ?? IMAGE.mobile}
                        alt=""
                        className={
                            imageUrl
                                ? 'size-full object-cover object-[0%_20%]'
                                : 'size-full object-cover object-[30%_40%]'
                        }
                    />
                    <div
                        aria-hidden
                        className="absolute inset-0 bg-gradient-to-b from-transparent to-background"
                    />
                </div>

                <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-12">
                    <div className="w-full max-w-sm motion-safe:animate-[login-rise_0.6s_ease-out_both]">
                        {brand}
                        {title && (
                            <div className="mt-8 mb-7">
                                <h1 className="text-3xl font-bold tracking-tight">
                                    {title}
                                </h1>
                                {description && (
                                    <p className="mt-1.5 text-muted-foreground">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}
                        {children}
                    </div>
                </div>

                <footer className="px-6 pb-6 text-center text-xs text-muted-foreground">
                    © {new Date().getFullYear()} Momentum Tech · Plataforma
                    PQRSF
                </footer>
            </main>
        </div>
    );
}
