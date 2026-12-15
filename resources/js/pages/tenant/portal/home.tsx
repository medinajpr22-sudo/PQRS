import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BellRing,
    FilePlus2,
    Hash,
    Search,
    ShieldCheck,
} from 'lucide-react';
import { InstitucionalHome } from '@/components/portal/institucional-home';
import { Reveal } from '@/components/portal/reveal';
import { SaludHome } from '@/components/portal/salud-home';
import { slaText, useT } from '@/i18n';
import { cn } from '@/lib/utils';
import type { PqrsTypeConfig, RiskLevelOption } from '@/types';

type Props = {
    types: PqrsTypeConfig[];
    privacyPolicyUrl: string;
    riskLevels: RiskLevelOption[];
};

export default function PortalHome({
    types,
    privacyPolicyUrl,
    riskLevels,
}: Props) {
    const { tenant } = usePage().props;
    const t = useT();
    // «Respuesta en máximo N días»: solo si la empresa lo activa.
    const showResponseTime = tenant?.theme.show_response_time === true;

    if (tenant?.theme.layout === 'institucional') {
        return (
            <>
                <Head title={t('nav.home')} />
                <InstitucionalHome
                    types={types}
                    showResponseTime={showResponseTime}
                    privacyPolicyUrl={privacyPolicyUrl}
                />
            </>
        );
    }

    // La plantilla «Salud» tiene su propio inicio (barra de consulta y tipos
    // con su definición).
    if (tenant?.theme.layout === 'salud') {
        return (
            <>
                <Head title={t('nav.home')} />
                <SaludHome types={types} riskLevels={riskLevels} />
            </>
        );
    }

    return (
        <>
            <Head title={t('nav.home')} />

            <div className="space-y-10">
                <div className="grid gap-4 md:grid-cols-2">
                    <Reveal className="h-full">
                        <ActionCard
                            href="/radicar"
                            icon={FilePlus2}
                            title={t('home.create.title')}
                            description={t('home.create.description')}
                            cta={t('nav.create')}
                            primary
                        />
                    </Reveal>
                    <Reveal delay={1} className="h-full">
                        <ActionCard
                            href="/consultar"
                            icon={Search}
                            title={t('home.track.title')}
                            description={t('home.track.description')}
                            cta={t('home.track.cta')}
                        />
                    </Reveal>
                </div>

                <section>
                    <Reveal>
                        <h2 className="text-xl font-semibold tracking-tight">
                            {t('home.types.title')}
                        </h2>
                        <p className="mt-1 text-sm text-zinc-500">
                            {t('home.types.description')}
                        </p>
                    </Reveal>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {types.map((type, i) => (
                            <Reveal
                                key={type.key}
                                delay={i % 3}
                                className="h-full"
                            >
                                <Link
                                    href={`/radicar?tipo=${type.key}`}
                                    className="group flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-(--brand) hover:shadow-md"
                                >
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-semibold">
                                            {type.label}
                                        </h3>
                                        <ArrowRight className="size-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-(--brand)" />
                                    </div>
                                    <p className="mt-1.5 flex-1 text-sm text-zinc-500">
                                        {type.description}
                                    </p>
                                    {showResponseTime && (
                                        <p className="mt-4 text-xs font-medium text-zinc-600">
                                            {t('common.answer_within')}{' '}
                                            <span className="text-(--brand)">
                                                {slaText(
                                                    t,
                                                    type.sla_days,
                                                    type.sla_unit,
                                                )}
                                            </span>
                                        </p>
                                    )}
                                </Link>
                            </Reveal>
                        ))}
                    </div>
                </section>

                <Reveal
                    as="section"
                    className="rounded-2xl bg-(--brand-soft) p-6 sm:p-8"
                >
                    <h2 className="text-lg font-semibold tracking-tight">
                        {t('home.how.title')}
                    </h2>
                    <ol className="mt-5 grid gap-6 sm:grid-cols-3">
                        <Step
                            delay={1}
                            icon={FilePlus2}
                            title={t('home.how.step1.title')}
                            text={t('home.how.step1.text')}
                        />
                        <Step
                            delay={2}
                            icon={Hash}
                            title={t('home.how.step2.title')}
                            text={t('home.how.step2.text')}
                        />
                        <Step
                            delay={3}
                            icon={BellRing}
                            title={t('home.how.step3.title')}
                            text={t('home.how.step3.text')}
                        />
                    </ol>
                </Reveal>

                <p className="flex items-start gap-2 text-xs text-zinc-500">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0" />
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
        </>
    );
}

function ActionCard({
    href,
    icon: Icon,
    title,
    description,
    cta,
    primary = false,
}: {
    href: string;
    icon: typeof Search;
    title: string;
    description: string;
    cta: string;
    primary?: boolean;
}) {
    return (
        <Link
            href={href}
            className="group flex h-full flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-7"
        >
            <span
                className={cn(
                    'flex size-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6',
                    primary
                        ? 'bg-(--brand) text-(--brand-fg)'
                        : 'bg-(--brand-soft) text-(--brand)',
                )}
            >
                <Icon className="size-6" />
            </span>
            <div className="flex-1">
                <h2 className="text-xl font-semibold tracking-tight">
                    {title}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-500">{description}</p>
            </div>
            <span
                className={
                    primary
                        ? 'inline-flex w-fit items-center gap-2 rounded-lg bg-(--brand) px-4 py-2 text-sm font-semibold text-(--brand-fg)'
                        : 'inline-flex w-fit items-center gap-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold'
                }
            >
                {cta}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
        </Link>
    );
}

function Step({
    icon: Icon,
    title,
    text,
    delay,
}: {
    icon: typeof Search;
    title: string;
    text: string;
    delay: number;
}) {
    return (
        <Reveal as="li" delay={delay} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-(--brand) shadow-sm">
                <Icon className="size-5" />
            </span>
            <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm text-zinc-600">{text}</p>
            </div>
        </Reveal>
    );
}

PortalHome.layout = { active: 'home' };
