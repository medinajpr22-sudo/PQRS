import { useForm } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Braces,
    Mail,
    MessageSquareQuote,
    Plus,
    Save,
    Trash2,
    Wand2,
} from 'lucide-react';
import type { FormEvent } from 'react';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { CompanyTemplate } from '@/lib/response-templates';
import { cn } from '@/lib/utils';
import tenants from '@/routes/tenants';
import type { Option } from '@/types';

type Messages = {
    received: { intro: string; outro: string; signature: string };
    templates: CompanyTemplate[];
};

export type CompanyMessagesProps = {
    messages: Messages;
    types: Option[];
    maxTemplates: number;
};

/* Textos de ejemplo: puntos de partida que la empresa ajusta y guarda. */

const RECEIVED_PRESET = {
    intro: [
        'Gracias por tomarte el tiempo de compartir con nosotros tu mensaje. Para nosotros, cada palabra cuenta, porque nos permite conocer tus inquietudes, comprender tus necesidades y seguir mejorando cada día.',
        'Te confirmamos que hemos recibido tu comunicación y que ya se encuentra registrada con el siguiente número de radicado:',
    ].join('\n\n'),
    outro: [
        'Nuestro equipo estará atento a tu solicitud y trabajará para brindarte una respuesta. Queremos que sepas que tu voz es importante y que detrás de cada mensaje hay personas dispuestas a escucharte y acompañarte.',
        'Porque cuidar también significa escuchar, comprender y estar cerca de ti.',
        'Gracias por confiar en nosotros.',
    ].join('\n\n'),
    signature: '{empresa}\nServimos con el Alma.',
};

const MISSION =
    '“Brindamos atención integral a los pacientes con enfermedades precursoras de daño renal o con enfermedad renal establecida, con alta calidad científica de la mano de la más alta calidez humana”';

const TEMPLATE_PRESETS: Omit<CompanyTemplate, 'id'>[] = [
    {
        title: 'Respuesta a queja o reclamo',
        description: 'Disculpa, respuesta y misión de la empresa.',
        types: ['queja', 'reclamo'],
        body: [
            'Un saludo afectuoso de su familia {empresa}.',
            'Ante su comentario recibido referente a “[motivo del comentario]”, nos permitimos primero pedir disculpas por los inconvenientes generados y esperamos que este tipo de situaciones no se vuelvan a presentar.',
            '[Escriba aquí la respuesta.]',
            `Agradecemos su comprensión y comentarios porque nos ayudan a ser mejores para Ustedes. En {empresa} ${MISSION}, no olvide que somos su segunda familia.`,
            'Atentamente,\n\n{funcionario}\n{empresa}',
        ].join('\n\n'),
    },
    {
        title: 'Contestación de felicitación',
        description: 'Agradecimiento y reconocimiento.',
        types: ['felicitacion'],
        body: [
            'Un saludo afectuoso de su familia {empresa}.',
            'Nos sentimos complacidos y orgullosos de recibir felicitaciones como las que Usted nos ha escrito respecto a [a quién felicita, p. ej. la Dra. Ana María, médica de sala] por “[motivo de la felicitación]”, motivo por el cual [le haremos un reconocimiento público].',
            `Recuerde siempre por favor que somos su segunda familia y vivimos nuestra misión realmente: ${MISSION}.`,
            'Son sus palabras de reconocimiento un motivo más para continuar haciendo de {empresa} una experiencia de atención con excelencia para Usted y sus acompañantes, porque somos más que hacer diálisis, SERVIMOS CON EL ALMA.',
            'Mil gracias por confiarnos su salud y tomarse su tiempo para hacernos el reconocimiento. Esperamos seguir contando con sus comentarios.',
            'Atentamente,\n\n{funcionario}\n{empresa}',
        ].join('\n\n'),
    },
];

const VARIABLES: [string, string][] = [
    ['{nombre}', 'nombre del ciudadano'],
    ['{radicado}', 'número de radicado'],
    ['{empresa}', 'nombre de la empresa'],
    ['{tipo}', 'petición, queja…'],
    ['{asunto}', 'asunto de la solicitud'],
    ['{fecha}', 'fecha de radicación'],
    ['{sede}', 'sede (correo)'],
    ['{funcionario}', 'quien responde (plantillas)'],
];

const SAMPLE: Record<string, string> = {
    nombre: 'María Pérez',
    radicado: 'MRS-NEI-2026-0001',
    tipo: 'Queja',
    asunto: 'Demora en la atención',
    fecha: '15 de diciembre de 2026',
    sede: 'Neiva',
    funcionario: 'Ana Gómez',
};

function newId(): string {
    return `c_${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
}

/**
 * Correo de «solicitud recibida» y plantillas de respuesta rápida de una
 * empresa (pestaña del panel central: solo el super administrador). Lo que
 * va entre [corchetes] se completa en cada respuesta.
 */
export function CompanyMessages({
    tenantId,
    companyName,
    messages,
    types,
    maxTemplates,
}: CompanyMessagesProps & { tenantId: string; companyName: string }) {
    const form = useForm<Messages>(messages);
    const { data, errors, processing, isDirty } = form;
    const err = errors as Record<string, string | undefined>;

    const setReceived = (key: keyof Messages['received'], value: string) =>
        form.setData('received', { ...data.received, [key]: value });

    const setTemplate = (index: number, patch: Partial<CompanyTemplate>) =>
        form.setData(
            'templates',
            data.templates.map((t, i) => (i === index ? { ...t, ...patch } : t)),
        );

    const addTemplate = (preset?: Omit<CompanyTemplate, 'id'>) =>
        form.setData('templates', [
            ...data.templates,
            preset
                ? { ...preset, id: newId() }
                : { id: newId(), title: '', description: '', types: [], body: '' },
        ]);

    const move = (index: number, delta: number) => {
        const next = [...data.templates];
        const target = index + delta;
        if (target < 0 || target >= next.length) return;
        [next[index], next[target]] = [next[target], next[index]];
        form.setData('templates', next);
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put(tenants.messages.update.url(tenantId), { preserveScroll: true });
    };

    const preview = (text: string) =>
        text.replace(/\{([a-z]+)\}/g, (m, k: string) =>
            k === 'empresa' ? (companyName ?? 'Tu empresa') : (SAMPLE[k] ?? m),
        );
    const paragraphs = (text: string) =>
        preview(text)
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean);

    return (
        <form onSubmit={submit} className="flex flex-col gap-6">

                <Card className="gap-3">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Braces className="size-4" />
                            Variables que se llenan solas
                        </CardTitle>
                        <CardDescription>
                            Escríbelas tal cual en los textos. Lo que pongas
                            entre <strong>[corchetes]</strong> en una plantilla
                            es lo que el funcionario cambia en cada respuesta
                            (lo que en tus documentos va en cursiva): queda
                            resaltado y no se puede enviar sin completarlo.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {VARIABLES.map(([v, help]) => (
                            <span
                                key={v}
                                className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-3 py-1 text-xs"
                            >
                                <code className="font-semibold text-primary">
                                    {v}
                                </code>
                                <span className="text-muted-foreground">
                                    {help}
                                </span>
                            </span>
                        ))}
                    </CardContent>
                </Card>

                <div className="grid gap-6 xl:grid-cols-5">
                    <Card className="xl:col-span-3">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Mail className="size-4" />
                                Correo de «solicitud recibida»
                            </CardTitle>
                            <CardDescription>
                                Sale apenas alguien radica. Entre los dos textos
                                va el número de radicado (destacado), el tipo,
                                la sede, el asunto, las fechas y el botón para
                                consultar el estado. Vacío = texto de la
                                plataforma.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    form.setData('received', RECEIVED_PRESET)
                                }
                            >
                                <Wand2 />
                                Usar texto sugerido
                            </Button>
                            <div className="grid gap-2">
                                <Label htmlFor="intro">
                                    Texto antes del número de radicado
                                </Label>
                                <Textarea
                                    id="intro"
                                    rows={7}
                                    value={data.received.intro}
                                    maxLength={3000}
                                    placeholder="Recibimos tu solicitud y ya está en manos de nuestro equipo…"
                                    onChange={(e) =>
                                        setReceived('intro', e.target.value)
                                    }
                                />
                                <p className="text-xs text-muted-foreground">
                                    Deja una línea en blanco entre párrafos.
                                </p>
                                <InputError message={err['received.intro']} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="outro">
                                    Texto después del número de radicado
                                </Label>
                                <Textarea
                                    id="outro"
                                    rows={6}
                                    value={data.received.outro}
                                    maxLength={3000}
                                    placeholder="Te avisaremos por este mismo medio cuando tengamos una respuesta."
                                    onChange={(e) =>
                                        setReceived('outro', e.target.value)
                                    }
                                />
                                <InputError message={err['received.outro']} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="signature">Firma</Label>
                                <Textarea
                                    id="signature"
                                    rows={3}
                                    value={data.received.signature}
                                    maxLength={300}
                                    placeholder={'Atentamente,\n{empresa}'}
                                    onChange={(e) =>
                                        setReceived('signature', e.target.value)
                                    }
                                />
                                <p className="text-xs text-muted-foreground">
                                    Por ejemplo, el nombre de la empresa y su
                                    lema en la línea de abajo.
                                </p>
                                <InputError
                                    message={err['received.signature']}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="xl:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-base">
                                Así lo verá el ciudadano
                            </CardTitle>
                            <CardDescription>
                                Vista previa con datos de ejemplo.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3 rounded-xl border bg-white p-5 text-sm leading-relaxed text-zinc-700 shadow-sm dark:bg-zinc-950 dark:text-zinc-200">
                                <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                                    Hola María Pérez,
                                </p>
                                {(data.received.intro
                                    ? paragraphs(data.received.intro)
                                    : [
                                          'Recibimos tu solicitud y ya está en manos de nuestro equipo. Guarda este número: con él puedes consultar su estado en cualquier momento.',
                                      ]
                                ).map((p, i) => (
                                    <p key={`i${i}`}>{p}</p>
                                ))}
                                <div className="rounded-lg bg-primary/10 px-4 py-3 text-center">
                                    <p className="text-xs text-muted-foreground">
                                        Número de radicado
                                    </p>
                                    <p className="font-mono text-lg font-bold text-primary">
                                        {SAMPLE.radicado}
                                    </p>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Tipo · Sede · Asunto · Fechas · botón
                                    «Consultar estado»
                                </p>
                                {(data.received.outro
                                    ? paragraphs(data.received.outro)
                                    : [
                                          'Te avisaremos por este mismo medio cuando tengamos una respuesta.',
                                      ]
                                ).map((p, i) => (
                                    <p key={`o${i}`}>{p}</p>
                                ))}
                                <p className="whitespace-pre-line">
                                    {data.received.signature
                                        ? preview(data.received.signature)
                                        : `Atentamente,\n${companyName ?? 'Tu empresa'}`}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <MessageSquareQuote className="size-4" />
                            Plantillas de respuesta rápida
                        </CardTitle>
                        <CardDescription>
                            Aparecen en «Ayuda a redactar» al responder una
                            PQRSF, antes de las de la plataforma. Se sugiere la
                            que tenga marcado el tipo de la solicitud.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {data.templates.length === 0 && (
                            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                Aún no hay plantillas propias. Crea una o parte
                                de un ejemplo.
                            </p>
                        )}

                        {data.templates.map((t, index) => (
                            <div
                                key={t.id}
                                className="space-y-3 rounded-xl border p-4"
                            >
                                <div className="flex flex-wrap items-start gap-3">
                                    <div className="grid min-w-56 flex-1 gap-1.5">
                                        <Label htmlFor={`title-${t.id}`}>
                                            Nombre
                                        </Label>
                                        <Input
                                            id={`title-${t.id}`}
                                            value={t.title}
                                            maxLength={80}
                                            placeholder="Respuesta a queja o reclamo"
                                            onChange={(e) =>
                                                setTemplate(index, {
                                                    title: e.target.value,
                                                })
                                            }
                                        />
                                        <InputError
                                            message={err[`templates.${index}.title`]}
                                        />
                                    </div>
                                    <div className="grid min-w-56 flex-1 gap-1.5">
                                        <Label htmlFor={`desc-${t.id}`}>
                                            Descripción (opcional)
                                        </Label>
                                        <Input
                                            id={`desc-${t.id}`}
                                            value={t.description}
                                            maxLength={160}
                                            onChange={(e) =>
                                                setTemplate(index, {
                                                    description: e.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="flex gap-1 pt-6">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            disabled={index === 0}
                                            onClick={() => move(index, -1)}
                                            aria-label="Subir"
                                        >
                                            <ArrowUp />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            disabled={
                                                index ===
                                                data.templates.length - 1
                                            }
                                            onClick={() => move(index, 1)}
                                            aria-label="Bajar"
                                        >
                                            <ArrowDown />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="text-red-600 hover:text-red-700"
                                            onClick={() =>
                                                form.setData(
                                                    'templates',
                                                    data.templates.filter(
                                                        (_, i) => i !== index,
                                                    ),
                                                )
                                            }
                                            aria-label="Borrar plantilla"
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                </div>

                                <fieldset className="space-y-1.5">
                                    <legend className="text-sm font-medium">
                                        Sugerirla para
                                    </legend>
                                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                                        {types.map((type) => (
                                            <label
                                                key={type.value}
                                                className="flex items-center gap-2 text-sm"
                                            >
                                                <Checkbox
                                                    checked={t.types.includes(
                                                        String(type.value),
                                                    )}
                                                    onCheckedChange={(v) =>
                                                        setTemplate(index, {
                                                            types:
                                                                v === true
                                                                    ? [
                                                                          ...t.types,
                                                                          String(
                                                                              type.value,
                                                                          ),
                                                                      ]
                                                                    : t.types.filter(
                                                                          (k) =>
                                                                              k !==
                                                                              String(
                                                                                  type.value,
                                                                              ),
                                                                      ),
                                                        })
                                                    }
                                                />
                                                {type.label}
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>

                                <div className="grid gap-1.5">
                                    <Label htmlFor={`body-${t.id}`}>Texto</Label>
                                    <Textarea
                                        id={`body-${t.id}`}
                                        rows={12}
                                        value={t.body}
                                        maxLength={6000}
                                        className="font-mono text-[13px] leading-relaxed"
                                        onChange={(e) =>
                                            setTemplate(index, {
                                                body: e.target.value,
                                            })
                                        }
                                    />
                                    <Highlighted text={t.body} />
                                    <InputError
                                        message={err[`templates.${index}.body`]}
                                    />
                                </div>
                            </div>
                        ))}
                        <InputError message={err.templates} />

                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={data.templates.length >= maxTemplates}
                                onClick={() => addTemplate()}
                            >
                                <Plus />
                                Nueva plantilla
                            </Button>
                            {TEMPLATE_PRESETS.map((preset) => (
                                <Button
                                    key={preset.title}
                                    type="button"
                                    variant="ghost"
                                    disabled={
                                        data.templates.length >= maxTemplates
                                    }
                                    onClick={() => addTemplate(preset)}
                                >
                                    <Wand2 />
                                    Ejemplo: {preset.title.toLowerCase()}
                                </Button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <div className="sticky bottom-4 flex justify-end">
                    <Button
                        type="submit"
                        disabled={processing || !isDirty}
                        className="shadow-lg"
                    >
                        {processing ? <Spinner /> : <Save />}
                        Guardar
                    </Button>
                </div>
        </form>
    );
}

/**
 * Debajo del texto: cómo se verá, con las variables en color y los
 * [textos por completar] resaltados.
 */
function Highlighted({ text }: { text: string }) {
    if (!text.trim()) return null;

    const parts = text.split(/(\{[a-z]+\}|\[[^\]\n]+\])/g);

    return (
        <div className="max-h-56 overflow-y-auto rounded-lg bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-line">
            {parts.map((part, i) => (
                <span
                    key={i}
                    className={cn(
                        /^\{[a-z]+\}$/.test(part) &&
                            'rounded bg-primary/10 px-1 font-semibold text-primary',
                        /^\[[^\]]+\]$/.test(part) &&
                            'rounded bg-amber-100 px-1 text-amber-900 italic dark:bg-amber-900/40 dark:text-amber-100',
                    )}
                >
                    {part}
                </span>
            ))}
        </div>
    );
}
