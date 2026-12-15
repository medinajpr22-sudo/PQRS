import { Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    BellRing,
    FilePlus2,
    FileWarning,
    Gavel,
    Hand,
    Hash,
    Heart,
    Lightbulb,
    Megaphone,
    Scale,
    Search,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { BrandStreaks } from '@/components/portal/portal-shell';
import { Reveal } from '@/components/portal/reveal';
import { slaText, useT } from '@/i18n';
import type { MessageKey } from '@/i18n';
import type { PqrsTypeConfig } from '@/types';

const ICONS: Record<string, LucideIcon> = {
    peticion: Hand,
    derecho_peticion: Scale,
    queja: FileWarning,
    reclamo: Megaphone,
    sugerencia: Lightbulb,
    felicitacion: Heart,
    denuncia: ShieldAlert,
    tutela: Gavel,
};

/**
 * Inicio del portal con la plantilla «Institucional»: tipos de solicitud en
 * tarjetas, franja de color para consultar por radicado y los pasos.
 */
export function InstitucionalHome({
    types,
    showResponseTime,
    privacyPolicyUrl,
}: {
    types: PqrsTypeConfig[];
    showResponseTime: boolean;
    privacyPolicyUrl: string;
}) {
    const t = useT();

    return (
        <div className="space-y-20">
            <section>
                <Reveal>
                    <h2 className="text-3xl font-bold tracking-tight text-zinc-900 md:text-4xl">
                        {t('home.types.title')}
                    </h2>
                    <p className="mt-3 max-w-2xl text-lg text-zinc-600 md:text-xl">
                        {t('home.types.description')}
                    </p>
                </Reveal>

                <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {types.map((type, i) => {
                        const Icon = ICONS[type.key] ?? Hand;

                        return (
                            <Reveal
                                key={type.key}
                                delay={i % 3}
                                className="h-full"
                            >
                                <Link
                                    href={`/radicar?tipo=${type.key}`}
                                    className="group flex h-full flex-col rounded-3xl border border-zinc-100 bg-white p-7 shadow-[0_8px_30px_rgba(0,0,0,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-(--brand)/40 hover:shadow-[0_16px_40px_rgba(0,0,0,0.09)]"
                                >
                                    <span className="flex size-14 items-center justify-center rounded-2xl bg-(--brand-soft) text-(--brand) transition-colors duration-300 group-hover:bg-(--brand) group-hover:text-(--brand-fg)">
                                        <Icon className="size-7" />
                                    </span>
                                    <h3 className="mt-5 text-2xl font-bold text-zinc-900">
                                        {type.label}
                                    </h3>
                                    {type.description && (
                                        <p className="mt-2 flex-1 text-base leading-relaxed text-zinc-600">
                                            {type.description}
                                        </p>
                                    )}
                                    {showResponseTime && (
                                        <p className="mt-4 text-sm font-medium text-zinc-500">
                                            {t('common.answer_within')}{' '}
                                            {slaText(
                                                t,
                                                type.sla_days,
                                                type.sla_unit,
                                            )}
                                        </p>
                                    )}
                                    <span className="mt-6 inline-flex items-center gap-2 text-base font-semibold text-(--brand)">
                                        {t('salud.send', {
                                            type: type.label.toLowerCase(),
                                        })}
                                        <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                                    </span>
                                </Link>
                            </Reveal>
                        );
                    })}
                </div>
            </section>

            <TrackingBand />

            <section>
                <Reveal>
                    <h2 className="text-3xl font-bold tracking-tight text-zinc-900 md:text-4xl">
                        {t('home.how.title')}
                    </h2>
                </Reveal>
                <ol className="mt-10 grid gap-8 md:grid-cols-3">
                    {(
                        [
                            ['home.how.step1', FilePlus2],
                            ['home.how.step2', Hash],
                            ['home.how.step3', BellRing],
                        ] as [string, LucideIcon][]
                    ).map(([key, Icon], i) => (
                        <Reveal
                            as="li"
                            key={key}
                            delay={i + 1}
                            className="flex gap-5"
                        >
                            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-(--brand) text-(--brand-fg) shadow-lg shadow-(--brand)/25">
                                <Icon className="size-6" />
                            </span>
                            <div>
                                <p className="text-xl font-bold text-zinc-900">
                                    {t(`${key}.title` as MessageKey)}
                                </p>
                                <p className="mt-1.5 text-base leading-relaxed text-zinc-600">
                                    {t(`${key}.text` as MessageKey)}
                                </p>
                            </div>
                        </Reveal>
                    ))}
                </ol>
            </section>

            <p className="flex items-start gap-2 text-base text-zinc-500">
                <ShieldCheck className="mt-1 size-5 shrink-0" />
                <span>
                    {t('home.privacy.notice')}
                    {privacyPolicyUrl && (
                        <>
                            {' '}
                            {t('home.privacy.see')}{' '}
                            <a
                                href={privacyPolicyUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline"
                            >
                                {t('home.privacy.link')}
                            </a>
                            .
                        </>
                    )}
                </span>
            </p>
        </div>
    );
}

/**
 * Franja del color de la marca: «¿Ya radicaste?» con el número de radicado.
 * El correo se pide en la consulta, para que nadie vea solicitudes ajenas.
 */
function TrackingBand() {
    const [radicado, setRadicado] = useState('');
    const t = useT();

    const submit = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            '/consultar',
            radicado.trim() ? { radicado: radicado.trim() } : {},
        );
    };

    return (
        <Reveal
            as="section"
            className="relative -mx-5 overflow-hidden bg-(--brand) px-5 py-14 text-(--brand-fg) sm:-mx-8 sm:px-8 md:mx-0 md:rounded-[2rem] md:px-14 md:py-16"
        >
            <BrandStreaks className="w-[45%] opacity-80" />
            <div className="relative max-w-2xl">
                <h2 className="text-3xl leading-tight font-bold md:text-4xl">
                    {t('inst.track.title')}
                </h2>
                <p className="mt-3 text-lg opacity-95 md:text-xl">
                    {t('home.track.description')}
                </p>
                <form
                    onSubmit={submit}
                    className="mt-8 flex flex-col gap-3 sm:flex-row"
                >
                    <input
                        name="radicado"
                        value={radicado}
                        onChange={(e) => setRadicado(e.target.value)}
                        placeholder={t('common.radicado_number')}
                        aria-label={t('common.radicado_number')}
                        className="h-14 w-full rounded-xl border-0 bg-white px-5 font-mono text-lg text-zinc-900 uppercase shadow-sm placeholder:font-sans placeholder:text-base placeholder:text-zinc-500 placeholder:normal-case focus:ring-4 focus:ring-white/40 focus:outline-none sm:flex-1"
                    />
                    <button
                        type="submit"
                        className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-7 text-lg font-semibold text-white transition-colors hover:bg-black"
                    >
                        <Search className="size-5" />
                        {t('nav.track')}
                    </button>
                </form>
            </div>
        </Reveal>
    );
}
