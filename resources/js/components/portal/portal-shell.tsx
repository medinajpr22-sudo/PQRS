import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ExternalLink,
    Facebook,
    FilePlus2,
    Home,
    Instagram,
    Linkedin,
    Music2,
    Search,
    Twitter,
    Youtube,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useLayoutEffect } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { enterDelay } from '@/components/portal/reveal';
import { useLocale, useT } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { readableTextColor } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SocialNetwork, TenantTheme } from '@/types';

type NavKey = 'home' | 'create' | 'track';

const NAV: {
    key: NavKey;
    labelKey: MessageKey;
    href: string;
    icon: typeof Home;
}[] = [
    { key: 'home', labelKey: 'nav.home', href: '/', icon: Home },
    { key: 'create', labelKey: 'nav.create', href: '/radicar', icon: FilePlus2 },
    {
        key: 'track',
        labelKey: 'nav.track',
        href: '/consultar',
        icon: Search,
    },
];

export type PortalShellProps = {
    tenantName: string;
    theme: TenantTheme;
    title?: string;
    description?: string;
    active?: NavKey;
    /** En la vista previa del panel central los enlaces no navegan. */
    preview?: boolean;
    children: ReactNode;
};

export function brandStyle(theme: PortalShellProps['theme']): CSSProperties {
    const fg = readableTextColor(theme.primary_color);
    const accentFg = readableTextColor(theme.accent_color);

    return {
        '--brand': theme.primary_color,
        '--brand-fg': fg,
        '--brand-accent': theme.accent_color,
        '--brand-accent-fg': accentFg,
        '--brand-soft': `color-mix(in oklab, ${theme.primary_color} 8%, white)`,
        '--brand-dark': `color-mix(in oklab, ${theme.primary_color} 70%, black)`,
        // Las utilidades de Tailwind (bg-primary, ring...) leen --color-*,
        // así que se redefinen aquí para que los componentes usen la marca.
        '--primary': theme.primary_color,
        '--primary-foreground': fg,
        '--ring': theme.primary_color,
        '--color-primary': theme.primary_color,
        '--color-primary-foreground': fg,
        '--color-ring': theme.primary_color,
        fontFamily: theme.font_family
            ? `${theme.font_family}, ui-sans-serif, system-ui, sans-serif`
            : undefined,
    } as CSSProperties;
}

function NavLink({
    item,
    active,
    preview,
    className,
    children,
}: {
    item: (typeof NAV)[number];
    active: boolean;
    preview?: boolean;
    className: string;
    children: ReactNode;
}) {
    if (preview) {
        return (
            <span className={className} data-active={active || undefined}>
                {children}
            </span>
        );
    }

    return (
        <Link
            href={item.href}
            className={className}
            data-active={active || undefined}
            prefetch
        >
            {children}
        </Link>
    );
}

function NavText({ item }: { item: (typeof NAV)[number] }) {
    const t = useT();

    return <>{t(item.labelKey)}</>;
}

function Logo({
    theme,
    tenantName,
    className,
}: {
    theme: TenantTheme;
    tenantName: string;
    className?: string;
}) {
    if (theme.logo_url) {
        return (
            <img
                src={theme.logo_url}
                alt={tenantName}
                className={cn('h-10 w-auto max-w-44 object-contain', className)}
            />
        );
    }

    const letters = tenantName
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

    return (
        <span
            className={cn(
                'flex size-10 items-center justify-center rounded-lg bg-(--brand) text-sm font-bold text-(--brand-fg)',
                className,
            )}
        >
            {letters}
        </span>
    );
}

function FooterContent({
    theme,
    tenantName,
    preview,
    className,
}: {
    theme: TenantTheme;
    tenantName: string;
    preview?: boolean;
    className?: string;
}) {
    const t = useT();
    const locale = useLocale();

    return (
        <div className={cn('space-y-3 text-sm', className)}>
            <p className="font-semibold">{tenantName}</p>
            {theme.footer_text && (
                <p className="whitespace-pre-line opacity-80">
                    {theme.footer_text}
                </p>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-1 opacity-80">
                {theme.website_url && (
                    <a
                        href={preview ? undefined : theme.website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                    >
                        {t('footer.website')}{' '}
                        <ExternalLink className="size-3" />
                    </a>
                )}
                {preview ? (
                    <span>{t('footer.staff')}</span>
                ) : (
                    <a href="/admin/login" className="hover:underline">
                        {t('footer.staff')}
                    </a>
                )}
            </div>
            {/* Sello de la Supersalud: solo aplica en Colombia. */}
            {locale === 'es' && <VigiladoSupersalud />}
        </div>
    );
}

/**
 * Sello «Vigilado Supersalud», igual en el pie de todas las empresas. Va
 * sobre fondo blanco para que se lea en cualquier diseño (pie oscuro o de
 * color de marca).
 */
function VigiladoSupersalud() {
    return (
        <span className="inline-flex rounded-md bg-white px-3 py-2">
            <img
                src="/images/vigilado-supersalud.png"
                alt="Vigilado Supersalud"
                width={494}
                height={144}
                className="h-9 w-auto"
            />
        </span>
    );
}

function FooterSystem() {
    const t = useT();

    return <>{t('footer.system')}</>;
}

function screenHeight(preview?: boolean): string {
    return preview ? 'min-h-[1280px]' : 'min-h-svh';
}

/**
 * Tamaño de la letra del portal (opción de cada empresa): se aplica a la
 * raíz del documento para que todo crezca en proporción. Al salir del
 * portal (p. ej. al panel) vuelve al tamaño normal.
 */
function useTextScale(scale: number | undefined, preview?: boolean) {
    useLayoutEffect(() => {
        if (preview || !scale || scale === 100) {
            return;
        }

        const root = document.documentElement;
        const previous = root.style.fontSize;
        root.style.fontSize = `${scale}%`;

        return () => {
            root.style.fontSize = previous;
        };
    }, [scale, preview]);
}

export function PortalShell(props: PortalShellProps) {
    const { theme } = props;

    useTextScale(theme.text_scale, props.preview);

    return (
        <div
            style={brandStyle(theme)}
            className="min-h-full bg-white text-zinc-900 antialiased"
        >
            {theme.layout === 'modern' ? (
                <ModernLayout {...props} />
            ) : theme.layout === 'minimal' ? (
                <MinimalLayout {...props} />
            ) : theme.layout === 'salud' ? (
                <SaludLayout {...props} />
            ) : theme.layout === 'institucional' ? (
                <InstitucionalLayout {...props} />
            ) : (
                <CorporateLayout {...props} />
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Salud: encabezado negro con franja de marca y pie negro             */
/* ------------------------------------------------------------------ */
function SaludLayout({
    tenantName,
    theme,
    title,
    description,
    active = 'home',
    preview,
    children,
}: PortalShellProps) {
    return (
        <div className={cn('flex flex-col bg-white', screenHeight(preview))}>
            <section className="border-b-[6px] border-(--brand) bg-black text-white">
                <div className="mx-auto max-w-6xl px-4 sm:px-6">
                    <div className="flex h-16 items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="rounded-lg bg-white p-1">
                                <Logo
                                    theme={theme}
                                    tenantName={tenantName}
                                    className="h-8"
                                />
                            </span>
                            {!theme.logo_url && (
                                <span className="truncate font-bold">
                                    {tenantName}
                                </span>
                            )}
                        </div>
                        <nav className="hidden items-center gap-1 md:flex">
                            {NAV.map((item) => (
                                <NavLink
                                    key={item.key}
                                    item={item}
                                    active={active === item.key}
                                    preview={preview}
                                    className="rounded-full px-4 py-2 text-sm font-medium text-white/75 transition-colors hover:text-white data-active:bg-(--brand) data-active:text-(--brand-fg)"
                                >
                                    <NavText item={item} />
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                    <div className="pt-10 pb-24 md:pt-14">
                        <h1
                            key={`title-${title ?? 'home'}`}
                            className="portal-enter max-w-3xl text-4xl leading-tight font-bold md:text-5xl"
                        >
                            {title ?? theme.hero_title}
                        </h1>
                        {(description ?? theme.hero_subtitle) && (
                            <p
                                key={`desc-${title ?? 'home'}`}
                                style={enterDelay(120)}
                                className="portal-enter mt-4 max-w-2xl text-base text-white/80 md:text-lg"
                            >
                                {description ?? theme.hero_subtitle}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
                {children}
            </main>

            <nav
                className={cn(
                    'fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t bg-white md:hidden',
                    preview && 'hidden',
                )}
            >
                {NAV.map((item) => (
                    <NavLink
                        key={item.key}
                        item={item}
                        active={active === item.key}
                        preview={preview}
                        className="flex flex-col items-center gap-1 py-2 text-[11px] text-zinc-500 data-active:text-(--brand)"
                    >
                        <item.icon className="size-5" />
                        <NavText item={item} />
                    </NavLink>
                ))}
            </nav>

            <footer className="border-t-[6px] border-(--brand) bg-black pb-16 text-zinc-200 md:pb-0">
                <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                    <FooterContent
                        theme={theme}
                        tenantName={tenantName}
                        preview={preview}
                    />
                </div>
            </footer>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Corporativo: barra superior, banner de color y pie oscuro           */
/* ------------------------------------------------------------------ */
function CorporateLayout({
    tenantName,
    theme,
    title,
    description,
    active = 'home',
    preview,
    children,
}: PortalShellProps) {
    return (
        <div className={cn('flex flex-col bg-zinc-50', screenHeight(preview))}>
            <header
                className={cn(
                    'top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur',
                    !preview && 'sticky',
                )}
            >
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <Logo theme={theme} tenantName={tenantName} />
                        {!theme.logo_url && (
                            <span className="truncate font-semibold">
                                {tenantName}
                            </span>
                        )}
                    </div>
                    <nav className="hidden items-center gap-1 md:flex">
                        {NAV.map((item) => (
                            <NavLink
                                key={item.key}
                                item={item}
                                active={active === item.key}
                                preview={preview}
                                className="rounded-md px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 data-active:text-(--brand)"
                            >
                                <NavText item={item} />
                            </NavLink>
                        ))}
                    </nav>
                </div>
            </header>

            <section className="relative overflow-hidden bg-(--brand) text-(--brand-fg)">
                <div
                    aria-hidden
                    className="portal-drift absolute inset-0 opacity-20"
                    style={{
                        backgroundImage:
                            'radial-gradient(circle at 85% 20%, var(--brand-accent) 0, transparent 35%), radial-gradient(circle at 10% 100%, var(--brand-dark) 0, transparent 45%)',
                    }}
                />
                <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6 md:pt-16">
                    <span className="mb-4 inline-block h-1 w-12 rounded-full bg-(--brand-accent)" />
                    <h1
                        key={`title-${title ?? 'home'}`}
                        className="portal-enter max-w-3xl text-3xl font-bold tracking-tight md:text-4xl"
                    >
                        {title ?? theme.hero_title}
                    </h1>
                    {(description ?? theme.hero_subtitle) && (
                        <p
                            key={`desc-${title ?? 'home'}`}
                            style={enterDelay(120)}
                            className="portal-enter mt-3 max-w-2xl text-base opacity-90 md:text-lg"
                        >
                            {description ?? theme.hero_subtitle}
                        </p>
                    )}
                </div>
            </section>

            <main className="relative mx-auto -mt-14 w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">
                {children}
            </main>

            <nav
                className={cn(
                    'fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t bg-white md:hidden',
                    preview && 'hidden',
                )}
            >
                {NAV.map((item) => (
                    <NavLink
                        key={item.key}
                        item={item}
                        active={active === item.key}
                        preview={preview}
                        className="flex flex-col items-center gap-1 py-2 text-[11px] text-zinc-500 data-active:text-(--brand)"
                    >
                        <item.icon className="size-5" />
                        <NavText item={item} />
                    </NavLink>
                ))}
            </nav>

            <footer className="bg-zinc-900 pb-16 text-zinc-200 md:pb-0">
                <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row">
                    <FooterContent
                        theme={theme}
                        tenantName={tenantName}
                        preview={preview}
                    />
                    <p className="self-end text-xs text-zinc-400">
                        <FooterSystem />
                    </p>
                </div>
            </footer>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Moderno: panel lateral de marca + contenido a la derecha            */
/* ------------------------------------------------------------------ */
function ModernLayout({
    tenantName,
    theme,
    title,
    description,
    active = 'home',
    preview,
    children,
}: PortalShellProps) {
    return (
        <div
            className={cn(
                'lg:grid lg:grid-cols-[minmax(320px,420px)_1fr]',
                screenHeight(preview),
            )}
        >
            <aside
                className={cn(
                    'relative overflow-hidden bg-(--brand) text-(--brand-fg)',
                    preview ? 'lg:h-[1280px]' : 'lg:sticky lg:top-0 lg:h-svh',
                )}
            >
                <div
                    aria-hidden
                    className="portal-drift absolute -right-24 -bottom-24 size-80 rounded-full bg-(--brand-accent) opacity-25 blur-2xl"
                />
                <div
                    aria-hidden
                    className="portal-drift absolute -top-20 -left-20 size-64 rounded-full bg-white opacity-10 [animation-direction:alternate-reverse]"
                />
                <div className="relative flex h-full flex-col gap-8 p-6 sm:p-10">
                    <div className="flex items-center gap-3">
                        <span className="rounded-xl bg-white p-2 shadow-sm">
                            <Logo
                                theme={theme}
                                tenantName={tenantName}
                                className="h-9"
                            />
                        </span>
                        {!theme.logo_url && (
                            <span className="font-semibold">{tenantName}</span>
                        )}
                    </div>

                    <div>
                        <h1
                            key={`title-${title ?? 'home'}`}
                            className="portal-enter text-3xl leading-tight font-bold tracking-tight lg:text-4xl"
                        >
                            {title ?? theme.hero_title}
                        </h1>
                        {(description ?? theme.hero_subtitle) && (
                            <p
                                key={`desc-${title ?? 'home'}`}
                                style={enterDelay(120)}
                                className="portal-enter mt-4 text-base opacity-90"
                            >
                                {description ?? theme.hero_subtitle}
                            </p>
                        )}
                    </div>

                    <nav className="flex flex-wrap gap-2 lg:flex-col">
                        {NAV.map((item) => (
                            <NavLink
                                key={item.key}
                                item={item}
                                active={active === item.key}
                                preview={preview}
                                className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/15 data-active:bg-white data-active:text-zinc-900 data-active:shadow-sm"
                            >
                                <item.icon className="size-4" />
                                <NavText item={item} />
                            </NavLink>
                        ))}
                    </nav>

                    <FooterContent
                        theme={theme}
                        tenantName={tenantName}
                        preview={preview}
                        className="mt-auto hidden text-xs lg:block"
                    />
                </div>
            </aside>

            <div
                className={cn(
                    'flex flex-col bg-zinc-50',
                    screenHeight(preview),
                )}
            >
                <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8 lg:py-14">
                    {children}
                </main>
                <footer className="border-t bg-white px-6 py-6 lg:hidden">
                    <FooterContent
                        theme={theme}
                        tenantName={tenantName}
                        preview={preview}
                    />
                </footer>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Minimalista: columna centrada, mucho aire                           */
/* ------------------------------------------------------------------ */
function MinimalLayout({
    tenantName,
    theme,
    title,
    description,
    active = 'home',
    preview,
    children,
}: PortalShellProps) {
    return (
        <div
            className={cn(
                'flex flex-col border-t-4 border-(--brand) bg-white',
                screenHeight(preview),
            )}
        >
            <header className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-4 pt-10 text-center">
                <Logo theme={theme} tenantName={tenantName} className="h-12" />
                <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
                    {tenantName}
                </p>
                <nav className="inline-flex flex-wrap justify-center gap-1 rounded-full bg-zinc-100 p-1">
                    {NAV.map((item) => (
                        <NavLink
                            key={item.key}
                            item={item}
                            active={active === item.key}
                            preview={preview}
                            className="rounded-full px-4 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 data-active:bg-white data-active:text-(--brand) data-active:shadow-sm"
                        >
                            <NavText item={item} />
                        </NavLink>
                    ))}
                </nav>
                <div className="pt-4">
                    <h1
                        key={`title-${title ?? 'home'}`}
                        className="portal-enter text-2xl font-semibold tracking-tight md:text-3xl"
                    >
                        {title ?? theme.hero_title}
                    </h1>
                    {(description ?? theme.hero_subtitle) && (
                        <p
                            key={`desc-${title ?? 'home'}`}
                            style={enterDelay(120)}
                            className="portal-enter mx-auto mt-2 max-w-xl text-zinc-500"
                        >
                            {description ?? theme.hero_subtitle}
                        </p>
                    )}
                </div>
            </header>

            <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
                {children}
            </main>

            <footer className="border-t">
                <FooterContent
                    theme={theme}
                    tenantName={tenantName}
                    preview={preview}
                    className="mx-auto max-w-3xl px-4 py-8 text-center text-zinc-600 [&>div]:justify-center"
                />
            </footer>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Institucional: encabezado blanco, foto grande en el inicio, franjas */
/* de color en las demás páginas y pie claro con redes sociales        */
/* ------------------------------------------------------------------ */
function InstitucionalLayout({
    tenantName,
    theme,
    title,
    description,
    active = 'home',
    preview,
    children,
}: PortalShellProps) {
    const t = useT();
    // El inicio no trae título: muestra la portada con la foto.
    const isHome = title === undefined;

    return (
        <div className={cn('flex flex-col bg-white', screenHeight(preview))}>
            <header
                className={cn(
                    'top-0 z-30 bg-white shadow-[0_2px_18px_rgba(0,0,0,0.06)]',
                    !preview && 'sticky',
                )}
            >
                <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <Logo
                            theme={theme}
                            tenantName={tenantName}
                            className="h-11 max-w-60"
                        />
                        {!theme.logo_url && (
                            <span className="truncate text-lg font-bold text-(--brand)">
                                {tenantName}
                            </span>
                        )}
                    </div>
                    <nav className="hidden items-center gap-8 md:flex">
                        {NAV.map((item) => (
                            <NavLink
                                key={item.key}
                                item={item}
                                active={active === item.key}
                                preview={preview}
                                className="relative py-2 text-[1.05rem] font-medium text-zinc-500 transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[3px] after:origin-left after:scale-x-0 after:rounded-full after:bg-linear-to-r after:from-(--brand) after:to-(--brand-soft) after:transition-transform after:duration-300 hover:text-(--brand) hover:after:scale-x-100 data-active:font-semibold data-active:text-(--brand) data-active:after:scale-x-100"
                            >
                                <NavText item={item} />
                            </NavLink>
                        ))}
                        {theme.website_url && (
                            <>
                                <span
                                    aria-hidden
                                    className="h-9 w-px bg-zinc-200"
                                />
                                <a
                                    href={preview ? undefined : theme.website_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[1.05rem] font-medium text-zinc-500 transition-colors hover:text-(--brand)"
                                >
                                    {t('footer.website')}
                                    <ExternalLink className="size-4" />
                                </a>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            {isHome ? (
                <InstitucionalHero theme={theme} preview={preview} />
            ) : (
                <section className="relative overflow-hidden bg-(--brand) text-(--brand-fg)">
                    <BrandStreaks />
                    <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8 md:py-20">
                        <p className="text-base font-medium opacity-90 md:text-lg">
                            {tenantName}
                        </p>
                        <h1
                            key={`title-${title}`}
                            className="portal-enter mt-2 max-w-3xl text-4xl leading-tight font-bold md:text-5xl"
                        >
                            {title}
                        </h1>
                        {description && (
                            <p
                                key={`desc-${title}`}
                                style={enterDelay(120)}
                                className="portal-enter mt-4 max-w-2xl text-lg leading-relaxed opacity-95 md:text-xl"
                            >
                                {description}
                            </p>
                        )}
                    </div>
                </section>
            )}

            <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-12 sm:px-8 md:py-16">
                {children}
            </main>

            <nav
                className={cn(
                    'fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t bg-white md:hidden',
                    preview && 'hidden',
                )}
            >
                {NAV.map((item) => (
                    <NavLink
                        key={item.key}
                        item={item}
                        active={active === item.key}
                        preview={preview}
                        className="flex flex-col items-center gap-1 py-2 text-xs text-zinc-500 data-active:text-(--brand)"
                    >
                        <item.icon className="size-5" />
                        <NavText item={item} />
                    </NavLink>
                ))}
            </nav>

            <footer className="border-t border-zinc-100 bg-white pb-20 md:pb-0">
                <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-2">
                    <div className="space-y-5">
                        <div className="flex items-center gap-3">
                            <Logo
                                theme={theme}
                                tenantName={tenantName}
                                className="h-11 max-w-60"
                            />
                            {!theme.logo_url && (
                                <span className="text-lg font-bold text-(--brand)">
                                    {tenantName}
                                </span>
                            )}
                        </div>
                        {theme.footer_text && (
                            <p className="max-w-md text-base whitespace-pre-line text-zinc-600">
                                {theme.footer_text}
                            </p>
                        )}
                        <InstitucionalSeal />
                    </div>
                    <div className="flex flex-col gap-6 md:items-end md:justify-between">
                        <SocialLinks theme={theme} preview={preview} />
                        <div className="flex flex-wrap gap-x-6 gap-y-2 text-base text-zinc-600 md:justify-end">
                            {theme.website_url && (
                                <a
                                    href={preview ? undefined : theme.website_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 hover:text-(--brand)"
                                >
                                    {t('footer.website')}
                                    <ExternalLink className="size-3.5" />
                                </a>
                            )}
                            {preview ? (
                                <span>{t('footer.staff')}</span>
                            ) : (
                                <a
                                    href="/admin/login"
                                    className="hover:text-(--brand)"
                                >
                                    {t('footer.staff')}
                                </a>
                            )}
                        </div>
                        <p className="text-sm text-zinc-500 md:text-right">
                            © {new Date().getFullYear()} {tenantName}.{' '}
                            {t('footer.rights')}
                        </p>
                    </div>
                </div>
            </footer>
        </div>
    );
}

/**
 * Portada del inicio: título grande en el color de la marca, subtítulo,
 * botones y, a la derecha, la foto de la empresa que se funde en blanco.
 * Sin foto, unas formas de la marca ocupan su lugar.
 */
function InstitucionalHero({
    theme,
    preview,
}: {
    theme: TenantTheme;
    preview?: boolean;
}) {
    const image = theme.hero_image_url;

    return (
        <section className="relative overflow-hidden bg-white">
            {image ? (
                <>
                    {/* Celular: la foto arriba, fundida hacia abajo. */}
                    <div className="relative h-60 sm:h-72 md:hidden">
                        <img
                            src={image}
                            alt=""
                            className="size-full object-cover"
                        />
                        <div
                            aria-hidden
                            className="absolute inset-0"
                            style={{
                                background:
                                    'linear-gradient(180deg, rgba(255,255,255,0) 55%, #fff 100%)',
                            }}
                        />
                    </div>
                    {/* Escritorio: la foto a la derecha, fundida hacia el texto. */}
                    <div
                        aria-hidden
                        className="absolute inset-y-0 right-0 hidden w-[62%] md:block"
                    >
                        <img
                            src={image}
                            alt=""
                            className="portal-enter size-full object-cover"
                        />
                        <div
                            className="absolute inset-0"
                            style={{
                                background:
                                    'linear-gradient(90deg, #fff 0%, rgba(255,255,255,0.88) 16%, rgba(255,255,255,0.35) 38%, rgba(255,255,255,0) 60%)',
                            }}
                        />
                    </div>
                </>
            ) : (
                <div
                    aria-hidden
                    className="absolute inset-y-0 right-0 hidden w-1/2 overflow-hidden md:block"
                >
                    <div className="absolute inset-0 bg-(--brand-soft)" />
                    <BrandStreaks tone="brand" />
                </div>
            )}

            <div className="relative mx-auto flex max-w-7xl flex-col justify-center px-5 pt-6 pb-14 sm:px-8 md:min-h-[560px] md:py-20">
                <div className="max-w-xl md:max-w-[46%]">
                    <h1 className="portal-enter text-4xl leading-[1.08] font-bold text-(--brand) md:text-5xl lg:text-6xl">
                        {theme.hero_title}
                    </h1>
                    {theme.hero_subtitle && (
                        <p
                            style={enterDelay(120)}
                            className="portal-enter mt-6 text-lg leading-relaxed text-zinc-800 md:text-xl"
                        >
                            {theme.hero_subtitle}
                        </p>
                    )}
                    <div
                        style={enterDelay(220)}
                        className="portal-enter mt-9 flex flex-wrap gap-3"
                    >
                        <NavLink
                            item={NAV[1]}
                            active={false}
                            preview={preview}
                            className="group inline-flex items-center gap-2 rounded-xl bg-(--brand) px-7 py-4 text-lg font-semibold text-(--brand-fg) shadow-lg shadow-(--brand)/25 transition-transform hover:-translate-y-0.5"
                        >
                            <NavText item={NAV[1]} />
                            <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                        </NavLink>
                        <NavLink
                            item={NAV[2]}
                            active={false}
                            preview={preview}
                            className="inline-flex items-center gap-2 rounded-xl border-2 border-(--brand) bg-white px-7 py-4 text-lg font-semibold text-(--brand) transition-colors hover:bg-(--brand-soft)"
                        >
                            <Search className="size-5" />
                            <NavText item={NAV[2]} />
                        </NavLink>
                    </div>
                </div>
            </div>
        </section>
    );
}

/**
 * Formas decorativas: círculos con una estela que se desvanece, en blanco
 * (sobre el color de la marca) o en el color de la marca (sobre blanco).
 */
export function BrandStreaks({
    tone = 'white',
    className,
}: {
    tone?: 'white' | 'brand';
    className?: string;
}) {
    const color = tone === 'white' ? '#ffffff' : 'var(--brand)';
    const trail =
        tone === 'white'
            ? 'rgba(255,255,255,0.55)'
            : 'color-mix(in oklab, var(--brand) 45%, transparent)';
    const pills = [
        { top: '8%', right: '30%', rotate: 0, length: 260, size: 74 },
        { top: '-6%', right: '4%', rotate: 40, length: 230, size: 82 },
        { top: '46%', right: '14%', rotate: 40, length: 300, size: 80 },
        { top: '58%', right: '-2%', rotate: 0, length: 200, size: 70 },
    ];

    return (
        <div
            aria-hidden
            className={cn(
                'pointer-events-none absolute inset-y-0 right-0 hidden w-[55%] md:block',
                className,
            )}
        >
            {pills.map((p, i) => (
                <div
                    key={i}
                    className="absolute"
                    style={{
                        top: p.top,
                        right: p.right,
                        transform: `rotate(${p.rotate}deg)`,
                        transformOrigin: 'right center',
                    }}
                >
                    {/* La animación va dentro: no pisa el giro de afuera. */}
                    <div
                        className="portal-drift flex items-center"
                        style={{ animationDelay: `${i * -4}s` }}
                    >
                    <span
                        className="rounded-full"
                        style={{
                            width: p.length,
                            height: p.size,
                            marginRight: -p.size,
                            background: `linear-gradient(90deg, transparent, ${trail})`,
                        }}
                    />
                    <span
                        className="rounded-full shadow-lg"
                        style={{
                            width: p.size,
                            height: p.size,
                            background: color,
                        }}
                    />
                    </div>
                </div>
            ))}
        </div>
    );
}

const SOCIAL: { key: SocialNetwork; label: string; icon: LucideIcon }[] = [
    { key: 'facebook', label: 'Facebook', icon: Facebook },
    { key: 'instagram', label: 'Instagram', icon: Instagram },
    { key: 'tiktok', label: 'TikTok', icon: Music2 },
    { key: 'youtube', label: 'YouTube', icon: Youtube },
    { key: 'linkedin', label: 'LinkedIn', icon: Linkedin },
    { key: 'x', label: 'X', icon: Twitter },
];

/** Redes sociales de la empresa: círculos del color de la marca. */
function SocialLinks({
    theme,
    preview,
}: {
    theme: TenantTheme;
    preview?: boolean;
}) {
    const t = useT();
    const links = SOCIAL.filter((s) => theme.social?.[s.key]);

    if (links.length === 0) {
        return null;
    }

    return (
        <ul aria-label={t('footer.social')} className="flex flex-wrap gap-3">
            {links.map((s) => (
                <li key={s.key}>
                    <a
                        href={preview ? undefined : theme.social?.[s.key]}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={s.label}
                        title={s.label}
                        className="flex size-12 items-center justify-center rounded-full bg-(--brand) text-(--brand-fg) transition-transform hover:-translate-y-0.5 hover:scale-105"
                    >
                        <s.icon className="size-5" />
                    </a>
                </li>
            ))}
        </ul>
    );
}

/** Sello «Vigilado Supersalud» (solo en español: aplica en Colombia). */
function InstitucionalSeal() {
    const locale = useLocale();

    return locale === 'es' ? (
        <img
            src="/images/vigilado-supersalud.png"
            alt="Vigilado Supersalud"
            width={494}
            height={144}
            className="h-14 w-auto"
        />
    ) : null;
}
