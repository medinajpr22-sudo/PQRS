import { useForm } from '@inertiajs/react';
import { ImageUp, Monitor, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import TenantThemeController from '@/actions/App/Http/Controllers/Central/TenantThemeController';
import InputError from '@/components/input-error';
import { PortalShell } from '@/components/portal/portal-shell';
import {
    ACCENT_PRESETS,
    ColorField,
    PANEL_ACCENT_PRESETS,
    PANEL_PRESETS,
    PanelThumb,
    PORTAL_PRESETS,
} from '@/components/tenants/color-field';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { fitImage } from '@/lib/fit-image';
import type { ImageLimits } from '@/lib/fit-image';
import { cn } from '@/lib/utils';
import type {
    PortalLayoutVariant,
    PortalTextSize,
    SocialNetwork,
    TenantTheme,
} from '@/types';

export type FontOption = {
    value: string;
    label: string;
    family: string;
    bunny: string | null;
};

/** Topes del servidor (UpdateTenantThemeRequest) y tamaño al reducirlas. */
const LOGO_LIMITS: ImageLimits = {
    maxKb: 2048,
    maxSide: 1200,
    output: 'image/png',
};
const ICON_LIMITS: ImageLimits = {
    maxKb: 1024,
    maxSide: 512,
    output: 'image/png',
};
const PHOTO_LIMITS: ImageLimits = {
    maxKb: 4096,
    maxSide: 2560,
    output: 'image/jpeg',
};

const LAYOUTS: {
    value: PortalLayoutVariant;
    label: string;
    description: string;
}[] = [
    {
        value: 'corporate',
        label: 'Corporativo',
        description: 'Barra superior, banner de color y pie oscuro.',
    },
    {
        value: 'modern',
        label: 'Moderno',
        description: 'Panel lateral de marca y contenido a la derecha.',
    },
    {
        value: 'minimal',
        label: 'Minimalista',
        description: 'Columna centrada, limpia y con mucho aire.',
    },
    {
        value: 'salud',
        label: 'Salud',
        description:
            'Encabezado negro, barra de consulta y tipos con su definición.',
    },
    {
        value: 'institucional',
        label: 'Institucional',
        description:
            'Encabezado blanco, foto grande en el inicio, franjas de color y redes sociales en el pie.',
    },
];

const TEXT_SIZES: { value: PortalTextSize; label: string; scale: number }[] = [
    { value: 'normal', label: 'Normal', scale: 100 },
    { value: 'large', label: 'Grande', scale: 112.5 },
    { value: 'xlarge', label: 'Muy grande', scale: 125 },
];

const SOCIAL_FIELDS: {
    key: SocialNetwork;
    label: string;
    placeholder: string;
}[] = [
    {
        key: 'facebook',
        label: 'Facebook',
        placeholder: 'https://facebook.com/…',
    },
    {
        key: 'instagram',
        label: 'Instagram',
        placeholder: 'https://instagram.com/…',
    },
    { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@…' },
    { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@…' },
    {
        key: 'linkedin',
        label: 'LinkedIn',
        placeholder: 'https://linkedin.com/company/…',
    },
    { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/…' },
];

export function ThemeEditor({
    tenantId,
    tenantName,
    theme,
    fonts,
}: {
    tenantId: string;
    tenantName: string;
    theme: TenantTheme;
    fonts: FontOption[];
}) {
    const form = useForm({
        layout: theme.layout,
        primary_color: theme.primary_color,
        accent_color: theme.accent_color,
        panel_color: theme.panel_color,
        panel_accent: theme.panel_accent,
        panel_highlight: theme.panel_highlight || theme.panel_accent,
        font: theme.font,
        hero_title: theme.hero_title,
        hero_subtitle: theme.hero_subtitle ?? '',
        footer_text: theme.footer_text ?? '',
        website_url: theme.website_url ?? '',
        logo: null as File | null,
        remove_logo: false,
        icon: null as File | null,
        remove_icon: false,
        login_image: null as File | null,
        remove_login_image: false,
        hero_image: null as File | null,
        remove_hero_image: false,
        text_size: (theme.text_size ?? 'normal') as PortalTextSize,
        show_response_time: theme.show_response_time === true,
        social: Object.fromEntries(
            SOCIAL_FIELDS.map((s) => [s.key, theme.social?.[s.key] ?? '']),
        ) as Record<SocialNetwork, string>,
    });

    const font = fonts.find((f) => f.value === form.data.font);

    // Carga la tipografía elegida para la vista previa.
    useEffect(() => {
        if (!font?.bunny) {
            return;
        }

        const id = `font-${font.value}`;

        if (document.getElementById(id)) {
            return;
        }

        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = `https://fonts.bunny.net/css?family=${font.bunny}&display=swap`;
        document.head.appendChild(link);
    }, [font]);

    const logoPreview = useMemo(
        () => (form.data.logo ? URL.createObjectURL(form.data.logo) : null),
        [form.data.logo],
    );

    const currentLogo = form.data.remove_logo
        ? null
        : (logoPreview ?? theme.logo_url);

    const iconPreview = useMemo(
        () => (form.data.icon ? URL.createObjectURL(form.data.icon) : null),
        [form.data.icon],
    );

    const currentIcon = form.data.remove_icon
        ? null
        : (iconPreview ?? theme.icon_url ?? null);

    const loginPreview = useMemo(
        () =>
            form.data.login_image
                ? URL.createObjectURL(form.data.login_image)
                : null,
        [form.data.login_image],
    );

    const currentLogin = form.data.remove_login_image
        ? null
        : (loginPreview ?? theme.login_image_url ?? null);

    const heroPreview = useMemo(
        () =>
            form.data.hero_image
                ? URL.createObjectURL(form.data.hero_image)
                : null,
        [form.data.hero_image],
    );

    const currentHero = form.data.remove_hero_image
        ? null
        : (heroPreview ?? theme.hero_image_url ?? null);

    const previewTheme: TenantTheme = {
        ...theme,
        ...form.data,
        logo_url: currentLogo,
        hero_image_url: currentHero,
        font_family: font?.family,
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(TenantThemeController.update.url(tenantId), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () =>
                form.setData((d) => ({
                    ...d,
                    logo: null,
                    remove_logo: false,
                    icon: null,
                    remove_icon: false,
                    login_image: null,
                    remove_login_image: false,
                    hero_image: null,
                    remove_hero_image: false,
                })),
        });
    };

    return (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <form onSubmit={submit} className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Plantilla</CardTitle>
                        <CardDescription>
                            Estructura visual del portal público.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {LAYOUTS.map((l) => (
                            <button
                                key={l.value}
                                type="button"
                                onClick={() => form.setData('layout', l.value)}
                                className={cn(
                                    'rounded-lg border p-3 text-left transition-colors hover:bg-muted/50',
                                    form.data.layout === l.value &&
                                        'border-primary ring-1 ring-primary',
                                )}
                            >
                                <LayoutThumb
                                    variant={l.value}
                                    color={form.data.primary_color}
                                />
                                <p className="mt-2 text-sm font-medium">
                                    {l.label}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {l.description}
                                </p>
                            </button>
                        ))}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Marca</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-5">
                        <ImagePicker
                            label="Logo"
                            buttonLabel="Subir logo"
                            current={currentLogo}
                            accept="image/png,image/jpeg,image/webp"
                            hint="Va en el encabezado del portal, en el panel y en los correos. PNG, JPG o WEBP; si pesa más de 2 MB se reduce sola. Ideal: fondo transparente."
                            error={form.errors.logo}
                            limits={LOGO_LIMITS}
                            onPick={(file) =>
                                form.setData((d) => ({
                                    ...d,
                                    logo: file,
                                    remove_logo: false,
                                }))
                            }
                            onRemove={() =>
                                form.setData((d) => ({
                                    ...d,
                                    logo: null,
                                    remove_logo: true,
                                }))
                            }
                        />

                        <ImagePicker
                            label="Ícono"
                            buttonLabel="Subir ícono"
                            current={currentIcon}
                            accept="image/png,image/jpeg,image/webp,image/x-icon,image/vnd.microsoft.icon"
                            hint="Solo para la pestaña del navegador y el acceso directo en el celular. Cuadrado, mínimo 64 × 64 px; PNG, JPG, WEBP o ICO; si pesa más de 1 MB se reduce sola. Si no subes uno, se usa el logo."
                            error={form.errors.icon}
                            limits={ICON_LIMITS}
                            square
                            onPick={(file) =>
                                form.setData((d) => ({
                                    ...d,
                                    icon: file,
                                    remove_icon: false,
                                }))
                            }
                            onRemove={() =>
                                form.setData((d) => ({
                                    ...d,
                                    icon: null,
                                    remove_icon: true,
                                }))
                            }
                        >
                            <BrowserTabPreview
                                icon={currentIcon ?? currentLogo}
                                title={tenantName}
                            />
                        </ImagePicker>

                        <ImagePicker
                            label="Fondo del inicio de sesión"
                            buttonLabel="Subir imagen"
                            current={currentLogin}
                            accept="image/png,image/jpeg,image/webp"
                            hint="Foto grande a la izquierda del login del panel de la empresa. Horizontal, ideal 1920 × 1080 px o más; PNG, JPG o WEBP; si pesa más de 4 MB se reduce sola. Deja el motivo principal arriba a la izquierda: abajo va el nombre de la empresa. Si no subes una, se usa la de la plataforma."
                            error={form.errors.login_image}
                            limits={PHOTO_LIMITS}
                            onPick={(file) =>
                                form.setData((d) => ({
                                    ...d,
                                    login_image: file,
                                    remove_login_image: false,
                                }))
                            }
                            onRemove={() =>
                                form.setData((d) => ({
                                    ...d,
                                    login_image: null,
                                    remove_login_image: true,
                                }))
                            }
                        >
                            <LoginPreview
                                image={currentLogin ?? DEFAULT_LOGIN_IMAGE}
                                title={tenantName}
                            />
                        </ImagePicker>

                        <ImagePicker
                            label="Foto del inicio (plantilla Institucional)"
                            buttonLabel="Subir foto"
                            current={currentHero}
                            accept="image/png,image/jpeg,image/webp"
                            hint="Foto grande a la derecha del título en el inicio del portal; se funde en blanco hacia el texto. Horizontal, ideal 1920 × 1000 px; JPG, PNG o WEBP; si pesa más de 4 MB se reduce sola. Deja a las personas hacia la derecha de la foto. Sin foto, se muestran formas del color de la marca."
                            error={form.errors.hero_image}
                            limits={PHOTO_LIMITS}
                            onPick={(file) =>
                                form.setData((d) => ({
                                    ...d,
                                    hero_image: file,
                                    remove_hero_image: false,
                                }))
                            }
                            onRemove={() =>
                                form.setData((d) => ({
                                    ...d,
                                    hero_image: null,
                                    remove_hero_image: true,
                                }))
                            }
                        />

                        <div className="grid gap-5 sm:grid-cols-2">
                            <ColorField
                                label="Color principal"
                                value={form.data.primary_color}
                                onChange={(v) =>
                                    form.setData('primary_color', v)
                                }
                                error={form.errors.primary_color}
                                presets={PORTAL_PRESETS}
                            />
                            <ColorField
                                label="Color de acento"
                                value={form.data.accent_color}
                                onChange={(v) =>
                                    form.setData('accent_color', v)
                                }
                                error={form.errors.accent_color}
                                presets={ACCENT_PRESETS}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label>Tipografía</Label>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {fonts.map((f) => (
                                    <button
                                        key={f.value}
                                        type="button"
                                        onClick={() =>
                                            form.setData('font', f.value)
                                        }
                                        className={cn(
                                            'rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50',
                                            form.data.font === f.value &&
                                                'border-primary ring-1 ring-primary',
                                        )}
                                        style={{ fontFamily: f.family }}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label>Tamaño de la letra del portal</Label>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {TEXT_SIZES.map((s) => (
                                    <button
                                        key={s.value}
                                        type="button"
                                        onClick={() =>
                                            form.setData('text_size', s.value)
                                        }
                                        className={cn(
                                            'rounded-md border px-3 py-2 text-left transition-colors hover:bg-muted/50',
                                            form.data.text_size === s.value &&
                                                'border-primary ring-1 ring-primary',
                                        )}
                                        style={{
                                            fontSize: `${(14 * s.scale) / 100}px`,
                                        }}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Todo el texto del portal público crece en
                                proporción (inicio, formulario, consulta y
                                encuesta). La vista previa lo muestra en tamaño
                                normal.
                            </p>
                            <InputError message={form.errors.text_size} />
                        </div>

                        <label className="flex items-start gap-3 rounded-lg border p-3">
                            <Checkbox
                                checked={form.data.show_response_time}
                                onCheckedChange={(v) =>
                                    form.setData(
                                        'show_response_time',
                                        v === true,
                                    )
                                }
                                className="mt-0.5"
                            />
                            <span>
                                <span className="text-sm font-medium">
                                    Mostrar el tiempo de respuesta en los tipos
                                    de solicitud
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                    Por ejemplo «Respuesta: hasta 15 días
                                    hábiles» en el inicio y en el formulario. El
                                    comprobante siempre muestra la fecha de
                                    respuesta.
                                </span>
                            </span>
                        </label>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Panel administrativo</CardTitle>
                        <CardDescription>
                            Colores del panel donde el personal de la empresa
                            gestiona sus PQRSF.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-5 sm:grid-cols-2">
                        <ColorField
                            label="Menú lateral"
                            value={form.data.panel_color}
                            onChange={(v) => form.setData('panel_color', v)}
                            error={form.errors.panel_color}
                            presets={PANEL_PRESETS}
                        />
                        <ColorField
                            label="Botones y enlaces"
                            value={form.data.panel_accent}
                            onChange={(v) => form.setData('panel_accent', v)}
                            error={form.errors.panel_accent}
                            presets={PANEL_ACCENT_PRESETS}
                        />
                        <ColorField
                            label="Íconos y gráficas"
                            value={form.data.panel_highlight}
                            onChange={(v) => form.setData('panel_highlight', v)}
                            error={form.errors.panel_highlight}
                            presets={PANEL_ACCENT_PRESETS}
                        />
                        <PanelThumb
                            highlight={form.data.panel_highlight}
                            color={form.data.panel_color}
                            accent={form.data.panel_accent}
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Textos del portal</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-5">
                        <div className="grid gap-2">
                            <Label htmlFor="hero_title">Título principal</Label>
                            <Input
                                id="hero_title"
                                value={form.data.hero_title}
                                onChange={(e) =>
                                    form.setData('hero_title', e.target.value)
                                }
                                maxLength={120}
                            />
                            <InputError message={form.errors.hero_title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="hero_subtitle">Subtítulo</Label>
                            <Textarea
                                id="hero_subtitle"
                                rows={2}
                                value={form.data.hero_subtitle}
                                onChange={(e) =>
                                    form.setData(
                                        'hero_subtitle',
                                        e.target.value,
                                    )
                                }
                                maxLength={300}
                            />
                            <InputError message={form.errors.hero_subtitle} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="footer_text">
                                Pie de página (dirección, teléfonos, horario)
                            </Label>
                            <Textarea
                                id="footer_text"
                                rows={3}
                                value={form.data.footer_text}
                                onChange={(e) =>
                                    form.setData('footer_text', e.target.value)
                                }
                                maxLength={500}
                            />
                            <InputError message={form.errors.footer_text} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="website_url">Sitio web</Label>
                            <Input
                                id="website_url"
                                type="url"
                                placeholder="https://"
                                value={form.data.website_url}
                                onChange={(e) =>
                                    form.setData('website_url', e.target.value)
                                }
                            />
                            <InputError message={form.errors.website_url} />
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Redes sociales</CardTitle>
                        <CardDescription>
                            Se muestran como íconos en el pie de la plantilla
                            Institucional. Deja vacías las que no uses.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                        {SOCIAL_FIELDS.map((s) => (
                            <div key={s.key} className="grid gap-2">
                                <Label htmlFor={`social-${s.key}`}>
                                    {s.label}
                                </Label>
                                <Input
                                    id={`social-${s.key}`}
                                    type="url"
                                    placeholder={s.placeholder}
                                    value={form.data.social[s.key]}
                                    onChange={(e) =>
                                        form.setData('social', {
                                            ...form.data.social,
                                            [s.key]: e.target.value,
                                        })
                                    }
                                />
                                <InputError
                                    message={
                                        (
                                            form.errors as Record<
                                                string,
                                                string | undefined
                                            >
                                        )[`social.${s.key}`]
                                    }
                                />
                            </div>
                        ))}
                    </CardContent>
                </Card>

                <div className="flex items-center justify-end gap-3">
                    {form.isDirty && (
                        <span className="text-sm text-muted-foreground">
                            Cambios sin guardar
                        </span>
                    )}
                    <Button type="submit" disabled={form.processing}>
                        {form.processing && <Spinner />}
                        Guardar diseño
                    </Button>
                </div>
            </form>

            <div className="xl:sticky xl:top-4 xl:self-start">
                <div className="overflow-hidden rounded-xl border bg-muted shadow-sm">
                    <div className="flex items-center gap-2 border-b bg-background px-3 py-2">
                        <span className="flex gap-1.5">
                            <span className="size-2.5 rounded-full bg-red-400" />
                            <span className="size-2.5 rounded-full bg-amber-400" />
                            <span className="size-2.5 rounded-full bg-emerald-400" />
                        </span>
                        <span className="flex flex-1 items-center justify-center gap-1.5 text-xs text-muted-foreground">
                            <Monitor className="size-3.5" />
                            Vista previa del portal
                        </span>
                    </div>
                    <div className="relative h-[640px] overflow-hidden bg-white">
                        <div className="pointer-events-none absolute top-0 left-0 h-[200%] w-[200%] origin-top-left scale-50">
                            <PortalShell
                                tenantName={tenantName}
                                theme={previewTheme}
                                preview
                            >
                                <PreviewContent />
                            </PortalShell>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function PreviewContent() {
    return (
        <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
                {['Radicar una solicitud', 'Consultar el estado'].map(
                    (t, i) => (
                        <div
                            key={t}
                            className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm"
                        >
                            <span
                                className={
                                    i === 0
                                        ? 'flex size-12 items-center justify-center rounded-xl bg-(--brand)'
                                        : 'flex size-12 items-center justify-center rounded-xl bg-(--brand-soft)'
                                }
                            />
                            <p className="mt-4 text-xl font-semibold">{t}</p>
                            <p className="mt-1.5 text-sm text-zinc-500">
                                Presenta o consulta tus peticiones, quejas,
                                reclamos y sugerencias en línea.
                            </p>
                            <span
                                className={
                                    i === 0
                                        ? 'mt-4 inline-block rounded-lg bg-(--brand) px-4 py-2 text-sm font-semibold text-(--brand-fg)'
                                        : 'mt-4 inline-block rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold'
                                }
                            >
                                {i === 0 ? 'Radicar PQRSF' : 'Consultar'}
                            </span>
                        </div>
                    ),
                )}
            </div>
            <div className="grid gap-3 md:grid-cols-3">
                {['Petición', 'Queja', 'Reclamo'].map((t) => (
                    <div
                        key={t}
                        className="rounded-xl border border-zinc-200 bg-white p-5"
                    >
                        <p className="font-semibold">{t}</p>
                        <p className="mt-1 text-sm text-zinc-500">
                            Descripción del tipo de solicitud.
                        </p>
                        <p className="mt-3 text-xs font-medium text-(--brand)">
                            15 días hábiles
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}

function LayoutThumb({
    variant,
    color,
}: {
    variant: PortalLayoutVariant;
    color: string;
}) {
    return (
        <div className="aspect-[4/3] overflow-hidden rounded-md border bg-zinc-50">
            {variant === 'corporate' && (
                <div className="flex h-full flex-col">
                    <div className="h-2 bg-white" />
                    <div className="h-6" style={{ backgroundColor: color }} />
                    <div className="mx-2 -mt-2 flex-1 rounded-sm border bg-white" />
                    <div className="mt-1 h-2 bg-zinc-800" />
                </div>
            )}
            {variant === 'modern' && (
                <div className="flex h-full">
                    <div className="w-2/5" style={{ backgroundColor: color }} />
                    <div className="flex-1 p-1.5">
                        <div className="h-full rounded-sm border bg-white" />
                    </div>
                </div>
            )}
            {variant === 'salud' && (
                <div className="flex h-full flex-col bg-white">
                    <div
                        className="h-7 border-b-2 bg-black"
                        style={{ borderColor: color }}
                    />
                    <div
                        className="mx-2 -mt-1.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: color }}
                    />
                    <div className="mx-2 mt-1.5 flex-1 space-y-1">
                        <div className="h-1 w-1/2 rounded bg-zinc-300" />
                        <div className="h-1 w-2/3 rounded bg-zinc-200" />
                        <div className="h-1 w-1/2 rounded bg-zinc-200" />
                    </div>
                    <div
                        className="h-2 border-t bg-black"
                        style={{ borderColor: color }}
                    />
                </div>
            )}
            {variant === 'institucional' && (
                <div className="flex h-full flex-col bg-white">
                    <div className="flex h-2.5 items-center justify-between bg-white px-1 shadow-sm">
                        <span
                            className="h-1 w-5 rounded"
                            style={{ backgroundColor: color }}
                        />
                        <span className="h-0.5 w-6 rounded bg-zinc-300" />
                    </div>
                    <div className="relative flex h-9 items-center px-1.5">
                        <div
                            className="absolute inset-y-0 right-0 w-1/2"
                            style={{
                                background: `linear-gradient(90deg, #fff, ${color}55)`,
                            }}
                        />
                        <div className="relative space-y-0.5">
                            <div
                                className="h-1.5 w-10 rounded"
                                style={{ backgroundColor: color }}
                            />
                            <div className="h-1 w-8 rounded bg-zinc-300" />
                        </div>
                    </div>
                    <div className="mx-1.5 grid flex-1 grid-cols-3 gap-0.5 py-1">
                        <div className="rounded-sm border" />
                        <div className="rounded-sm border" />
                        <div className="rounded-sm border" />
                    </div>
                    <div
                        className="mx-1.5 mb-1 h-2 rounded-sm"
                        style={{ backgroundColor: color }}
                    />
                </div>
            )}
            {variant === 'minimal' && (
                <div
                    className="flex h-full flex-col items-center border-t-2 bg-white p-1.5"
                    style={{ borderColor: color }}
                >
                    <div
                        className="size-2 rounded-full"
                        style={{ backgroundColor: color }}
                    />
                    <div className="mt-1 h-1 w-1/3 rounded bg-zinc-200" />
                    <div className="mt-1.5 w-2/3 flex-1 rounded-sm border" />
                </div>
            )}
        </div>
    );
}

/**
 * Imagen de la marca (logo o ícono) con vista previa, subir y quitar.
 */
/** Imagen del login cuando la empresa no sube una (la de la plataforma). */
const DEFAULT_LOGIN_IMAGE = '/images/login-momentum.webp';

/** Miniatura de cómo queda el login: imagen a la izquierda, formulario a la derecha. */
function LoginPreview({ image, title }: { image: string; title: string }) {
    return (
        <div
            aria-hidden
            className="flex h-16 w-28 overflow-hidden rounded-lg border bg-white shadow-sm"
        >
            <div className="relative w-[55%] overflow-hidden bg-zinc-800">
                <img
                    src={image}
                    alt=""
                    className="absolute inset-0 size-full object-cover object-[0%_20%]"
                />
                <span className="absolute inset-x-1 bottom-1 truncate text-[6px] leading-tight font-bold text-white drop-shadow">
                    {title}
                </span>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-1 px-1.5">
                <span className="h-1 w-3/4 rounded bg-zinc-300" />
                <span className="h-2 rounded bg-zinc-200" />
                <span className="h-2 rounded bg-zinc-200" />
                <span className="h-2 rounded bg-zinc-400" />
            </div>
        </div>
    );
}

function ImagePicker({
    label,
    buttonLabel,
    current,
    accept,
    hint,
    error,
    limits,
    square = false,
    onPick,
    onRemove,
    children,
}: {
    label: string;
    buttonLabel: string;
    current: string | null;
    accept: string;
    hint: string;
    error?: string;
    limits: ImageLimits;
    square?: boolean;
    onPick: (file: File | null) => void;
    onRemove: () => void;
    children?: React.ReactNode;
}) {
    const [preparing, setPreparing] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    const pick = async (file: File) => {
        setProblem(null);
        setPreparing(true);

        try {
            onPick(await fitImage(file, limits));
        } catch (e) {
            setProblem(
                e instanceof Error ? e.message : 'No se pudo usar la imagen.',
            );
        } finally {
            setPreparing(false);
        }
    };

    return (
        <div className="grid gap-2">
            <Label>{label}</Label>
            <div className="flex flex-wrap items-center gap-4">
                <div
                    className={cn(
                        'flex size-16 shrink-0 items-center justify-center overflow-hidden border bg-white',
                        square ? 'rounded-xl p-2' : 'rounded-lg p-1.5',
                    )}
                >
                    {current ? (
                        <img
                            src={current}
                            alt=""
                            className="max-h-full max-w-full object-contain"
                        />
                    ) : (
                        <ImageUp className="size-6 text-muted-foreground" />
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" asChild>
                        <label className="cursor-pointer">
                            {preparing ? <Spinner /> : <ImageUp />}
                            {preparing ? 'Preparando…' : buttonLabel}
                            <input
                                type="file"
                                accept={accept}
                                className="sr-only"
                                disabled={preparing}
                                onChange={(e) => {
                                    const file = e.target.files?.[0];

                                    if (file) {
                                        void pick(file);
                                    }

                                    // Permite volver a elegir el mismo archivo.
                                    e.target.value = '';
                                }}
                            />
                        </label>
                    </Button>
                    {current && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setProblem(null);
                                onRemove();
                            }}
                        >
                            <Trash2 />
                            Quitar
                        </Button>
                    )}
                </div>
                {children}
            </div>
            <p className="text-xs text-muted-foreground">{hint}</p>
            <InputError message={problem ?? error} />
        </div>
    );
}

/**
 * Así se verá el ícono en una pestaña del navegador.
 */
function BrowserTabPreview({
    icon,
    title,
}: {
    icon: string | null;
    title: string;
}) {
    return (
        <div
            aria-hidden
            className="flex w-56 items-center gap-2 rounded-t-lg border border-b-0 bg-muted/60 px-3 py-2 text-xs sm:ml-auto"
        >
            {icon ? (
                <img src={icon} alt="" className="size-4 object-contain" />
            ) : (
                <span className="size-4 rounded-sm bg-muted-foreground/30" />
            )}
            <span className="flex-1 truncate">{title}</span>
            <X className="size-3 text-muted-foreground" />
        </div>
    );
}
