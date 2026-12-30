import { Head, useForm } from '@inertiajs/react';
import { Angry, Frown, Laugh, Meh, Send, Smile } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { FormEvent } from 'react';
import SurveyController from '@/actions/App/Http/Controllers/Tenant/SurveyController';
import InputError from '@/components/input-error';
import { PortalCard } from '@/components/portal/portal-card';
import { SedePicker } from '@/components/portal/sede-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/i18n';
import type { MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import type { PublicSurvey, SurveyQuestion } from '@/types';

type Props = {
    survey: PublicSurvey;
    initialSede: number | null;
    sedeParam: string | null;
};

type Answer = string | number | boolean | null;

type SurveyData = {
    sede_id: string;
    eps: string;
    program: string;
    answers: Record<string, Answer>;
    website: string;
    sede_param: string;
};

/** Escala de 5 niveles, de la mejor a la peor. */
const FACES: { value: number; icon: LucideIcon; tone: string }[] = [
    { value: 5, icon: Laugh, tone: 'text-emerald-600 border-emerald-500 bg-emerald-50' },
    { value: 4, icon: Smile, tone: 'text-lime-600 border-lime-500 bg-lime-50' },
    { value: 3, icon: Meh, tone: 'text-amber-600 border-amber-500 bg-amber-50' },
    { value: 2, icon: Frown, tone: 'text-orange-600 border-orange-500 bg-orange-50' },
    { value: 1, icon: Angry, tone: 'text-red-600 border-red-500 bg-red-50' },
];

export default function Survey({ survey, initialSede, sedeParam }: Props) {
    const t = useT();
    const form = useForm<SurveyData>({
        sede_id:
            initialSede !== null
                ? String(initialSede)
                : survey.sedes.length === 1
                  ? String(survey.sedes[0].value)
                  : '',
        eps: '',
        program: survey.programs.length === 1 ? survey.programs[0] : '',
        answers: Object.fromEntries(survey.questions.map((q) => [q.key, null])),
        website: '',
        sede_param: sedeParam ?? '',
    });
    const { data, errors, processing } = form;
    const errorFor = (key: string) =>
        (errors as Record<string, string | undefined>)[`answers.${key}`];

    const setAnswer = (key: string, value: Answer) =>
        form.setData('answers', { ...data.answers, [key]: value });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(SurveyController.store.url(), {
            preserveScroll: false,
            onError: () => {
                // Lleva a la primera pregunta con error.
                requestAnimationFrame(() => {
                    document
                        .querySelector<HTMLElement>('[data-invalid="true"]')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
            },
        });
    };

    const hasErrors = Object.keys(errors).length > 0;

    return (
        <>
            <Head title={survey.title} />

            <form onSubmit={submit} className="space-y-5" noValidate>
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {survey.title}
                    </h1>
                    {survey.intro && (
                        <p className="text-sm text-zinc-600">{survey.intro}</p>
                    )}
                    <p className="text-xs text-zinc-500">
                        {t('survey.anonymous_note')}
                    </p>
                </div>

                {hasErrors && (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
                    >
                        {(errors as Record<string, string>).answers ??
                            t('survey.errors')}
                    </div>
                )}

                {/* Campo trampa para robots: oculto para las personas. */}
                <div aria-hidden="true" className="hidden">
                    <label>
                        Website
                        <input
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            value={data.website}
                            onChange={(e) => form.setData('website', e.target.value)}
                        />
                    </label>
                </div>

                <PortalCard
                    step={1}
                    title={t('survey.about.title')}
                    description={t('survey.about.description')}
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        {survey.sedes.length > 0 && (
                            <div className="sm:col-span-2">
                                <SedePicker
                                    sedes={survey.sedes}
                                    label={t('survey.sede')}
                                    placeholder={t('survey.sede_placeholder')}
                                    initial={data.sede_id}
                                    onChange={(value) => form.setData('sede_id', value)}
                                    error={errors.sede_id}
                                    required
                                />
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="eps">
                                {t('survey.eps')} <Req />
                            </Label>
                            {survey.eps.length > 0 ? (
                                <NativeSelect
                                    id="eps"
                                    value={data.eps}
                                    onChange={(e) => form.setData('eps', e.target.value)}
                                    aria-invalid={!!errors.eps}
                                    data-invalid={!!errors.eps}
                                >
                                    <option value="">{t('survey.eps_placeholder')}</option>
                                    {survey.eps.map((eps) => (
                                        <option key={eps} value={eps}>
                                            {eps}
                                        </option>
                                    ))}
                                </NativeSelect>
                            ) : (
                                <Input
                                    id="eps"
                                    value={data.eps}
                                    maxLength={120}
                                    placeholder={t('survey.eps_free_placeholder')}
                                    onChange={(e) => form.setData('eps', e.target.value)}
                                    aria-invalid={!!errors.eps}
                                    data-invalid={!!errors.eps}
                                />
                            )}
                            <InputError message={errors.eps} />
                        </div>

                        {survey.programs.length > 0 && (
                            <div className="grid gap-2">
                                <Label htmlFor="program">
                                    {t('survey.program')} <Req />
                                </Label>
                                <NativeSelect
                                    id="program"
                                    value={data.program}
                                    onChange={(e) => form.setData('program', e.target.value)}
                                    aria-invalid={!!errors.program}
                                    data-invalid={!!errors.program}
                                >
                                    <option value="">{t('survey.program_placeholder')}</option>
                                    {survey.programs.map((p) => (
                                        <option key={p} value={p}>
                                            {p}
                                        </option>
                                    ))}
                                </NativeSelect>
                                <InputError message={errors.program} />
                            </div>
                        )}
                    </div>
                </PortalCard>

                <PortalCard
                    step={2}
                    title={t('survey.opinion.title')}
                    description={t('survey.opinion.description')}
                >
                    <ol className="space-y-7">
                        {survey.questions.map((q, index) => (
                            <li
                                key={q.key}
                                data-invalid={!!errorFor(q.key)}
                                className="space-y-3"
                            >
                                <div>
                                    <p className="font-medium">
                                        <span className="mr-1.5 text-zinc-400">
                                            {index + 1}.
                                        </span>
                                        {q.label}{' '}
                                        {q.required ? (
                                            <Req />
                                        ) : (
                                            <span className="text-xs font-normal text-zinc-500">
                                                ({t('survey.optional')})
                                            </span>
                                        )}
                                    </p>
                                    {q.help && (
                                        <p className="mt-0.5 text-sm text-zinc-500">
                                            {q.help}
                                        </p>
                                    )}
                                </div>

                                <QuestionInput
                                    question={q}
                                    value={data.answers[q.key] ?? null}
                                    onChange={(v) => setAnswer(q.key, v)}
                                    invalid={!!errorFor(q.key)}
                                />
                                <InputError message={errorFor(q.key)} />
                            </li>
                        ))}
                    </ol>
                </PortalCard>

                <div className="flex justify-end">
                    <Button
                        type="submit"
                        size="lg"
                        disabled={processing}
                        className="w-full bg-(--brand) text-(--brand-fg) hover:bg-(--brand)/90 sm:w-auto"
                    >
                        {processing ? <Spinner /> : <Send />}
                        {t('survey.submit')}
                    </Button>
                </div>
            </form>
        </>
    );
}

function Req() {
    return (
        <span aria-hidden="true" className="text-red-600">
            *
        </span>
    );
}

function QuestionInput({
    question,
    value,
    onChange,
    invalid,
}: {
    question: SurveyQuestion;
    value: Answer;
    onChange: (value: Answer) => void;
    invalid: boolean;
}) {
    const t = useT();
    const naLabel = question.na_label || t('survey.not_applicable');

    // Escala con textos (formato institucional): una opción por renglón.
    if (
        (question.type === 'rating' || question.type === 'nps') &&
        question.scale &&
        question.scale.length > 0
    ) {
        return (
            <LabeledScale
                question={question}
                levels={[
                    ...question.scale,
                    ...(question.allow_na ? [{ value: 'na' as const, label: naLabel }] : []),
                ]}
                value={value}
                onChange={onChange}
                invalid={invalid}
            />
        );
    }

    switch (question.type) {
        case 'rating':
            return (
                <div
                    role="radiogroup"
                    aria-label={question.label}
                    aria-invalid={invalid}
                    className="flex flex-wrap gap-2"
                >
                    {FACES.map((face) => {
                        const selected = value === face.value;

                        return (
                            <button
                                key={face.value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => onChange(face.value)}
                                className={cn(
                                    'flex min-w-[4.75rem] flex-1 flex-col items-center gap-1 rounded-xl border-2 px-2 py-2.5 text-xs font-medium transition-colors sm:flex-none',
                                    selected
                                        ? face.tone
                                        : 'border-zinc-200 text-zinc-500 hover:border-zinc-300 hover:bg-zinc-50',
                                )}
                            >
                                <face.icon className="size-8" strokeWidth={1.75} />
                                {t(`survey.scale.${face.value}` as MessageKey)}
                            </button>
                        );
                    })}
                    {question.allow_na && (
                        <button
                            type="button"
                            role="radio"
                            aria-checked={value === 'na'}
                            onClick={() => onChange('na')}
                            className={cn(
                                'flex min-w-[4.75rem] items-center justify-center rounded-xl border-2 px-3 py-2.5 text-xs font-medium transition-colors',
                                value === 'na'
                                    ? 'border-zinc-500 bg-zinc-100 text-zinc-800'
                                    : 'border-dashed border-zinc-200 text-zinc-500 hover:bg-zinc-50',
                            )}
                        >
                            {naLabel}
                        </button>
                    )}
                </div>
            );

        case 'nps':
            return (
                <div className="space-y-1.5">
                    <div
                        role="radiogroup"
                        aria-label={question.label}
                        aria-invalid={invalid}
                        className="grid grid-cols-11 gap-1"
                    >
                        {Array.from({ length: 11 }, (_, n) => {
                            const selected = value === n;
                            const tone =
                                n >= 9
                                    ? 'border-emerald-500 bg-emerald-500 text-white'
                                    : n >= 7
                                      ? 'border-amber-500 bg-amber-400 text-white'
                                      : 'border-red-500 bg-red-500 text-white';

                            return (
                                <button
                                    key={n}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    onClick={() => onChange(n)}
                                    className={cn(
                                        'flex h-10 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors',
                                        selected
                                            ? tone
                                            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50',
                                    )}
                                >
                                    {n}
                                </button>
                            );
                        })}
                    </div>
                    <div className="flex justify-between text-xs text-zinc-500">
                        <span>{t('survey.nps.low')}</span>
                        <span>{t('survey.nps.high')}</span>
                    </div>
                    {question.allow_na && (
                        <button
                            type="button"
                            role="radio"
                            aria-checked={value === 'na'}
                            onClick={() => onChange('na')}
                            className={cn(
                                'rounded-lg border-2 px-3 py-2 text-xs font-medium transition-colors',
                                value === 'na'
                                    ? 'border-zinc-500 bg-zinc-100 text-zinc-800'
                                    : 'border-dashed border-zinc-200 text-zinc-500 hover:bg-zinc-50',
                            )}
                        >
                            {naLabel}
                        </button>
                    )}
                </div>
            );

        case 'yes_no':
            return (
                <div role="radiogroup" aria-label={question.label} aria-invalid={invalid} className="flex gap-2">
                    {[
                        { v: true, label: t('survey.yes') },
                        { v: false, label: t('survey.no') },
                    ].map((option) => (
                        <button
                            key={String(option.v)}
                            type="button"
                            role="radio"
                            aria-checked={value === option.v}
                            onClick={() => onChange(option.v)}
                            className={cn(
                                'min-w-24 rounded-xl border-2 px-4 py-2.5 text-sm font-medium transition-colors',
                                value === option.v
                                    ? 'border-(--brand) bg-(--brand) text-(--brand-fg)'
                                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50',
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            );

        case 'choice':
            return (
                <div role="radiogroup" aria-label={question.label} aria-invalid={invalid} className="flex flex-wrap gap-2">
                    {question.options.map((option) => (
                        <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={value === option}
                            onClick={() => onChange(option)}
                            className={cn(
                                'rounded-xl border-2 px-4 py-2 text-sm font-medium transition-colors',
                                value === option
                                    ? 'border-(--brand) bg-(--brand) text-(--brand-fg)'
                                    : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50',
                            )}
                        >
                            {option}
                        </button>
                    ))}
                </div>
            );

        default:
            return (
                <Textarea
                    rows={4}
                    maxLength={2000}
                    placeholder={t('survey.text_placeholder')}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => onChange(e.target.value)}
                    aria-invalid={invalid}
                    aria-label={question.label}
                />
            );
    }
}

/**
 * Escala con textos («Siempre», «Casi siempre»…): botones grandes, uno por
 * renglón, de la mejor a la peor opción; «No aplica» va al final.
 */
function LabeledScale({
    question,
    levels,
    value,
    onChange,
    invalid,
}: {
    question: SurveyQuestion;
    levels: { value: number | 'na'; label: string }[];
    value: Answer;
    onChange: (value: Answer) => void;
    invalid: boolean;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={question.label}
            aria-invalid={invalid}
            className="grid gap-2 sm:max-w-md"
        >
            {levels.map((level) => {
                const selected = value === level.value;
                const na = level.value === 'na';

                return (
                    <button
                        key={String(level.value)}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange(level.value)}
                        className={cn(
                            'flex min-h-12 items-center gap-3 rounded-xl border-2 px-4 py-2.5 text-left text-sm font-medium transition-colors',
                            selected
                                ? 'border-(--brand) bg-(--brand)/10 text-zinc-900'
                                : na
                                  ? 'border-dashed border-zinc-200 text-zinc-500 hover:bg-zinc-50'
                                  : 'border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50',
                        )}
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                                selected ? 'border-(--brand)' : 'border-zinc-300',
                            )}
                        >
                            {selected && (
                                <span className="size-2.5 rounded-full bg-(--brand)" />
                            )}
                        </span>
                        {level.label}
                    </button>
                );
            })}
        </div>
    );
}

Survey.layout = {
    title: 'survey.layout_title',
    description: 'survey.layout_description',
};
