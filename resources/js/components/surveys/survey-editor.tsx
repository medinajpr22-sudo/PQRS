import { useForm } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    EyeOff,
    Lock,
    Plus,
    RotateCcw,
    Save,
    Trash2,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type {
    SurveyQuestionSetting,
    SurveyQuestionType,
    SurveySettingsData,
} from '@/types';

export const QUESTION_TYPES: Record<SurveyQuestionType, { label: string; hint: string }> = {
    rating: { label: 'Escala (caritas de 1 a 5 o con textos)', hint: 'Muy buena, Buena, Regular, Mala, Muy mala' },
    nps: { label: 'Recomendación (0 a 10 o con textos)', hint: 'Se mide como NPS' },
    yes_no: { label: 'Sí / No', hint: '' },
    choice: { label: 'Una opción de una lista', hint: 'Escribe una opción por línea' },
    text: { label: 'Texto libre', hint: '' },
};

/** Qué mide cada pregunta base en el tablero. */
const BUILTIN_ROLE: Record<string, string> = {
    experience: 'Satisfacción global',
    recommend: 'NPS',
    rights: '% derechos y deberes',
    humanization: 'Promedio de humanización',
    humanization_program: 'Programa de humanización',
    pharmacy: 'Promedio de farmacia',
    observations: 'Observaciones recientes',
};

/** Escalas y recomendación: admiten textos propios y «No aplica». */
function isScale(type: SurveyQuestionType): boolean {
    return type === 'rating' || type === 'nps';
}

function newKey(): string {
    return `q_${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
}

/**
 * Editor de la encuesta: textos, preguntas base (texto, ocultar, opcional)
 * y preguntas propias. Lo usan el panel de la empresa y el central.
 */
export function SurveyEditor({
    survey,
    defaults,
    maxCustom,
    submitUrl,
}: {
    survey: SurveySettingsData;
    defaults: SurveySettingsData;
    maxCustom: number;
    submitUrl: string;
}) {
    const form = useForm<SurveySettingsData>(survey);
    const { data, errors, processing, isDirty } = form;
    const [newType, setNewType] = useState<SurveyQuestionType>('rating');
    const err = errors as Record<string, string | undefined>;
    const defaultsByKey = Object.fromEntries(defaults.questions.map((q) => [q.key, q]));
    const customCount = data.questions.filter((q) => !q.builtin).length;

    const update = (index: number, patch: Partial<SurveyQuestionSetting>) =>
        form.setData(
            'questions',
            data.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)),
        );

    const move = (index: number, delta: number) => {
        const next = [...data.questions];
        const target = index + delta;

        if (target < 0 || target >= next.length) return;

        [next[index], next[target]] = [next[target], next[index]];
        form.setData('questions', next);
    };

    const remove = (index: number) =>
        form.setData('questions', data.questions.filter((_, i) => i !== index));

    const add = () =>
        form.setData('questions', [
            ...data.questions,
            {
                key: newKey(),
                type: newType,
                label: '',
                help: '',
                required: false,
                enabled: true,
                builtin: false,
                allow_na: false,
                na_label: '',
                options: newType === 'choice' ? ['', ''] : [],
            },
        ]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.put(submitUrl, { preserveScroll: true });
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Encuesta</CardTitle>
                    <CardDescription>
                        Textos que ve el paciente al abrir el enlace o el QR.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <label className="flex items-start gap-3 rounded-lg border p-3">
                        <Checkbox
                            checked={data.enabled}
                            onCheckedChange={(v) => form.setData('enabled', v === true)}
                            className="mt-0.5"
                        />
                        <span>
                            <span className="text-sm font-medium">Recibir respuestas</span>
                            <span className="block text-xs text-muted-foreground">
                                Si la apagas, el enlace y los QR dejan de funcionar (las respuestas guardadas se conservan).
                            </span>
                        </span>
                    </label>

                    <div className="grid gap-2">
                        <Label htmlFor="survey-title">Título</Label>
                        <Input
                            id="survey-title"
                            value={data.title}
                            maxLength={150}
                            placeholder={defaults.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                        />
                        <InputError message={err.title} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="survey-intro">Presentación</Label>
                        <Textarea
                            id="survey-intro"
                            rows={2}
                            value={data.intro}
                            maxLength={600}
                            placeholder={defaults.intro}
                            onChange={(e) => form.setData('intro', e.target.value)}
                        />
                        <InputError message={err.intro} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="survey-thanks">Mensaje al terminar</Label>
                        <Textarea
                            id="survey-thanks"
                            rows={2}
                            value={data.thanks}
                            maxLength={600}
                            placeholder={defaults.thanks}
                            onChange={(e) => form.setData('thanks', e.target.value)}
                        />
                        <InputError message={err.thanks} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Antes de las preguntas, la encuesta siempre pide la sede, la EPS
                        (de Catálogos) y el programa (de Catálogos). La fecha y hora se
                        guardan solas al enviar.
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Preguntas</CardTitle>
                    <CardDescription>
                        Las preguntas base alimentan los indicadores del tablero: puedes
                        cambiar su texto, ocultarlas o volverlas opcionales, pero no
                        borrarlas. Las propias se crean y se borran libremente.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    {data.questions.map((q, index) => (
                        <QuestionRow
                            key={q.key}
                            index={index}
                            question={q}
                            fallback={defaultsByKey[q.key]}
                            errors={err}
                            first={index === 0}
                            last={index === data.questions.length - 1}
                            onChange={(patch) => update(index, patch)}
                            onMove={(delta) => move(index, delta)}
                            onRemove={() => remove(index)}
                        />
                    ))}
                    <InputError message={err.questions} />

                    <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed p-3">
                        <label className="grid gap-1.5 text-sm font-medium">
                            Nueva pregunta
                            <NativeSelect
                                value={newType}
                                onChange={(e) => setNewType(e.target.value as SurveyQuestionType)}
                                className="w-64"
                            >
                                {Object.entries(QUESTION_TYPES).map(([value, t]) => (
                                    <option key={value} value={value}>
                                        {t.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </label>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={add}
                            disabled={customCount >= maxCustom}
                        >
                            <Plus />
                            Agregar pregunta
                        </Button>
                        <span className="pb-2 text-xs text-muted-foreground">
                            {customCount} de {maxCustom} preguntas propias
                        </span>
                    </div>
                </CardContent>
            </Card>

            <div className="sticky bottom-4 flex justify-end">
                <Button type="submit" disabled={processing || !isDirty} className="shadow-md">
                    {processing ? <Spinner /> : <Save />}
                    Guardar encuesta
                </Button>
            </div>
        </form>
    );
}

function QuestionRow({
    index,
    question: q,
    fallback,
    errors,
    first,
    last,
    onChange,
    onMove,
    onRemove,
}: {
    index: number;
    question: SurveyQuestionSetting;
    fallback?: SurveyQuestionSetting;
    errors: Record<string, string | undefined>;
    first: boolean;
    last: boolean;
    onChange: (patch: Partial<SurveyQuestionSetting>) => void;
    onMove: (delta: number) => void;
    onRemove: () => void;
}) {
    const e = (field: string) => errors[`questions.${index}.${field}`];
    const optionsError =
        e('options') ??
        Object.entries(errors).find(([k]) => k.startsWith(`questions.${index}.options.`))?.[1];

    return (
        <div
            className={cn(
                'space-y-3 rounded-lg border p-4',
                !q.enabled && 'bg-muted/40',
            )}
        >
            <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                    {index + 1}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                    {QUESTION_TYPES[q.type].label}
                </span>
                {q.builtin ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                        <Lock className="size-3" />
                        Base · {BUILTIN_ROLE[q.key] ?? 'indicador'}
                    </span>
                ) : (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
                        Propia
                    </span>
                )}
                {!q.enabled && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <EyeOff className="size-3" />
                        Oculta
                    </span>
                )}
                <div className="ml-auto flex gap-1">
                    <Button type="button" variant="ghost" size="icon" disabled={first} onClick={() => onMove(-1)} aria-label="Subir">
                        <ArrowUp />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" disabled={last} onClick={() => onMove(1)} aria-label="Bajar">
                        <ArrowDown />
                    </Button>
                    {q.builtin && fallback && (q.label !== fallback.label || q.help !== fallback.help) && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Volver al texto original"
                            aria-label="Volver al texto original"
                            onClick={() => onChange({ label: fallback.label, help: fallback.help })}
                        >
                            <RotateCcw />
                        </Button>
                    )}
                    {!q.builtin && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-red-600 hover:text-red-700"
                            onClick={onRemove}
                            aria-label="Borrar pregunta"
                        >
                            <Trash2 />
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid gap-2">
                <Textarea
                    rows={2}
                    value={q.label}
                    maxLength={400}
                    placeholder={fallback?.label ?? 'Escribe la pregunta'}
                    onChange={(ev) => onChange({ label: ev.target.value })}
                    aria-label={`Texto de la pregunta ${index + 1}`}
                    aria-invalid={!!e('label')}
                />
                <InputError message={e('label')} />
                <Textarea
                    rows={q.help.length > 120 ? 3 : 1}
                    value={q.help}
                    maxLength={600}
                    placeholder={fallback?.help || 'Ayuda o aclaración (opcional)'}
                    onChange={(ev) => onChange({ help: ev.target.value })}
                    aria-label={`Ayuda de la pregunta ${index + 1}`}
                    aria-invalid={!!e('help')}
                    className="min-h-9"
                />
                <InputError message={e('help')} />
            </div>

            {!q.builtin && (
                <div className="grid gap-2 sm:max-w-xs">
                    <Label className="text-xs">Tipo de respuesta</Label>
                    <NativeSelect
                        value={q.type}
                        onChange={(ev) => {
                            const type = ev.target.value as SurveyQuestionType;
                            onChange({
                                type,
                                // Las opciones de una lista no sirven como textos de una escala.
                                options:
                                    type === 'choice'
                                        ? q.type === 'choice' && q.options.length > 0
                                            ? q.options
                                            : ['', '']
                                        : isScale(type) && isScale(q.type)
                                          ? q.options
                                          : [],
                                allow_na: isScale(type) ? q.allow_na : false,
                            });
                        }}
                    >
                        {Object.entries(QUESTION_TYPES).map(([value, t]) => (
                            <option key={value} value={value}>
                                {t.label}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
            )}

            {q.type === 'choice' && (
                <div className="grid gap-2">
                    <Label className="text-xs">Opciones (una por línea)</Label>
                    <Textarea
                        rows={Math.max(3, q.options.length)}
                        value={q.options.join('\n')}
                        onChange={(ev) => onChange({ options: ev.target.value.split('\n') })}
                        aria-invalid={!!optionsError}
                    />
                    <InputError message={optionsError} />
                </div>
            )}

            {isScale(q.type) && (
                <div className="grid gap-2">
                    <Label className="text-xs">
                        Textos de la escala (opcional)
                    </Label>
                    <Textarea
                        rows={Math.max(2, Math.min(5, q.options.length))}
                        value={q.options.join('\n')}
                        placeholder={
                            q.type === 'nps'
                                ? 'Definitivamente sí\nProbablemente sí\nProbablemente no\nDefinitivamente no'
                                : 'Siempre\nCasi siempre\nUsualmente no\nNunca'
                        }
                        onChange={(ev) =>
                            onChange({
                                options:
                                    ev.target.value === ''
                                        ? []
                                        : ev.target.value.split('\n'),
                            })
                        }
                        aria-label={`Textos de la escala de la pregunta ${index + 1}`}
                        aria-invalid={!!optionsError}
                    />
                    <p className="text-xs text-muted-foreground">
                        De 2 a 5 opciones, una por línea y de la mejor a la peor.
                        Vacío ={' '}
                        {q.type === 'nps'
                            ? 'números del 0 al 10'
                            : 'caritas de Muy buena a Muy mala'}
                        . Los indicadores del tablero siguen funcionando: la
                        primera opción es la mejor.
                    </p>
                    <InputError message={optionsError} />
                </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <Toggle checked={q.enabled} onChange={(v) => onChange({ enabled: v })}>
                    Mostrar en la encuesta
                </Toggle>
                <Toggle checked={q.required} onChange={(v) => onChange({ required: v })} disabled={!q.enabled}>
                    Obligatoria
                </Toggle>
                {isScale(q.type) && (
                    <Toggle checked={q.allow_na} onChange={(v) => onChange({ allow_na: v })} disabled={!q.enabled}>
                        Opción «No aplica»
                    </Toggle>
                )}
                {isScale(q.type) && q.allow_na && (
                    <label className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Texto:</span>
                        <Input
                            value={q.na_label ?? ''}
                            maxLength={40}
                            placeholder="No aplica"
                            onChange={(ev) => onChange({ na_label: ev.target.value })}
                            className="h-8 w-40"
                            aria-label={`Texto de «No aplica» de la pregunta ${index + 1}`}
                            aria-invalid={!!e('na_label')}
                        />
                    </label>
                )}
            </div>
            <InputError message={e('na_label')} />
        </div>
    );
}

function Toggle({
    checked,
    onChange,
    disabled,
    children,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    disabled?: boolean;
    children: string;
}) {
    return (
        <label className={cn('flex items-center gap-2', disabled && 'opacity-50')}>
            <Checkbox
                checked={checked}
                disabled={disabled}
                onCheckedChange={(v) => onChange(v === true)}
            />
            {children}
        </label>
    );
}
