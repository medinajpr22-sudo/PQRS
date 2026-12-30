import { Check, FileUp, Paperclip, Pencil, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cloneElement, isValidElement, useId, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { formatFileSize } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Piezas del asistente «Registrar PQRSF» (pasos, interruptores y resumen). */

export type WizardStep = {
    title: string;
    /** Qué se llena en el paso. */
    text: string;
    icon: LucideIcon;
};

/**
 * Pasos del registro: en fila arriba (celular y portátil) o en columna al
 * lado del formulario (pantallas anchas).
 */
export function Stepper({
    steps,
    current,
    completed,
    onSelect,
}: {
    steps: WizardStep[];
    current: number;
    /** Último paso ya completado (0 = ninguno). */
    completed: number;
    onSelect: (step: number) => void;
}) {
    return (
        <Card className="rounded-2xl p-4 xl:p-5">
            <ol className="isolate grid grid-cols-4 xl:grid-cols-1 xl:gap-1">
                {steps.map(({ title, text, icon: Icon }, i) => {
                    const step = i + 1;
                    const active = step === current;
                    const done = !active && step <= completed;

                    return (
                        <li key={title} className="relative">
                            {i > 0 && (
                                <span
                                    aria-hidden
                                    className={cn(
                                        'absolute top-5 right-1/2 h-0.5 w-full transition-colors duration-300 xl:-top-5 xl:right-auto xl:left-[1.94rem] xl:h-10 xl:w-0.5',
                                        step <= Math.max(current, completed)
                                            ? 'bg-emerald-500'
                                            : 'bg-border',
                                    )}
                                />
                            )}
                            <button
                                type="button"
                                aria-current={active ? 'step' : undefined}
                                disabled={!active && step > completed + 1}
                                onClick={() => onSelect(step)}
                                className={cn(
                                    'relative z-10 flex w-full flex-col items-center gap-2 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 enabled:cursor-pointer xl:flex-row xl:gap-3 xl:p-3 xl:text-left',
                                    active && 'xl:bg-(--panel-tint)',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-10 shrink-0 items-center justify-center rounded-xl border-2 transition-colors',
                                        active &&
                                            'panel-tile border-transparent shadow-sm',
                                        done &&
                                            'border-emerald-600 bg-emerald-600 text-white',
                                        !active &&
                                            !done &&
                                            'border-border bg-card text-muted-foreground',
                                    )}
                                >
                                    {done ? (
                                        <Check className="size-5" />
                                    ) : (
                                        <Icon className="size-5" />
                                    )}
                                </span>
                                <span className="min-w-0 px-1 text-center xl:px-0 xl:text-left">
                                    <span
                                        className={cn(
                                            'block text-xs leading-tight font-medium sm:text-sm',
                                            active && 'font-bold',
                                            !active &&
                                                !done &&
                                                'text-muted-foreground',
                                        )}
                                    >
                                        {title}
                                        {done && (
                                            <span className="sr-only">
                                                {' '}
                                                (completado)
                                            </span>
                                        )}
                                    </span>
                                    <span className="mt-0.5 hidden text-xs leading-snug text-muted-foreground xl:block">
                                        {text}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </Card>
    );
}

export function StepPanel({
    step,
    total,
    icon: Icon,
    title,
    description,
    children,
}: {
    step: number;
    total: number;
    icon: LucideIcon;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <Card className="animate-in gap-0 rounded-2xl p-0 duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
            <div className="flex items-center gap-4 border-b px-5 py-5 sm:px-7">
                <span
                    aria-hidden
                    className="panel-tile flex size-12 shrink-0 items-center justify-center rounded-2xl"
                >
                    <Icon className="size-6" />
                </span>
                <div>
                    <p className="text-xs font-bold text-(--panel-ink)">
                        Paso {step} de {total}
                    </p>
                    <h2 className="text-xl leading-tight font-bold">{title}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        {description}
                    </p>
                </div>
            </div>
            <div className="grid gap-7 p-5 sm:p-7">{children}</div>
        </Card>
    );
}

/** Grupo de campos con su subtítulo. */
export function FieldGroup({
    icon: Icon,
    title,
    text,
    children,
}: {
    icon: LucideIcon;
    title: string;
    text?: string;
    children: ReactNode;
}) {
    return (
        <section className="grid gap-4">
            <div className="flex items-center gap-2.5">
                <Icon aria-hidden className="size-5 text-(--panel-ink)" />
                <div>
                    <h3 className="font-bold">{title}</h3>
                    {text && (
                        <p className="text-sm text-muted-foreground">{text}</p>
                    )}
                </div>
            </div>
            {children}
        </section>
    );
}

/** Lo que se lleva registrado, siempre a la vista en pantallas anchas. */
export function LiveSummary({
    rows,
}: {
    rows: { icon: LucideIcon; label: string; value: string }[];
}) {
    return (
        <Card className="hidden gap-4 rounded-2xl p-5 xl:flex">
            <h2 className="text-sm font-bold">Así va el registro</h2>
            <dl className="grid gap-3.5 text-sm">
                {rows.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-3">
                        <Icon
                            aria-hidden
                            className={cn(
                                'mt-0.5 size-4 shrink-0',
                                value
                                    ? 'text-(--panel-ink)'
                                    : 'text-muted-foreground/60',
                            )}
                        />
                        <div className="min-w-0">
                            <dt className="text-xs text-muted-foreground">
                                {label}
                            </dt>
                            <dd
                                className={cn(
                                    'line-clamp-2 break-words',
                                    value
                                        ? 'font-semibold'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {value || 'Por definir'}
                            </dd>
                        </div>
                    </div>
                ))}
            </dl>
        </Card>
    );
}

/** Fila completa que se prende y se apaga. */
export function SwitchRow({
    checked,
    onChange,
    title,
    description,
    icon,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    title: string;
    description: string;
    icon?: ReactNode;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                checked
                    ? 'border-primary/30 bg-primary/5'
                    : 'bg-muted/40 hover:bg-muted/70',
            )}
        >
            <span className="flex items-center gap-3">
                {icon && (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--panel-tint) text-(--panel-ink) [&>svg]:size-5">
                        {icon}
                    </span>
                )}
                <span>
                    <span className="block text-sm font-semibold">{title}</span>
                    <span className="block text-xs text-muted-foreground">
                        {description}
                    </span>
                </span>
            </span>
            <span
                aria-hidden
                className={cn(
                    'relative h-6 w-11 shrink-0 rounded-full transition-colors',
                    checked ? 'bg-primary' : 'bg-zinc-300 dark:bg-zinc-600',
                )}
            >
                <span
                    className={cn(
                        'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform',
                        checked && 'translate-x-5',
                    )}
                />
            </span>
        </button>
    );
}

/** Tarjeta que se elige (tipo de solicitud, nivel de riesgo, cierre). */
export function ChoiceCard({
    selected,
    onSelect,
    className,
    children,
}: {
    selected: boolean;
    onSelect: () => void;
    className?: string;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={onSelect}
            className={cn(
                'relative cursor-pointer rounded-xl border-2 p-3 transition outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                selected
                    ? 'border-primary bg-primary/5'
                    : 'bg-card hover:border-primary/40 hover:shadow-sm',
                className,
            )}
        >
            {selected && (
                <span
                    aria-hidden
                    className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                    <Check className="size-3.5" />
                </span>
            )}
            {children}
        </button>
    );
}

export function Field({
    label,
    icon: Icon,
    error,
    hint,
    required = false,
    className,
    children,
}: {
    label: string;
    /** Ícono dentro del campo. */
    icon?: LucideIcon;
    error?: string;
    hint?: string;
    required?: boolean;
    className?: string;
    /** Un solo control: recibe el id de la etiqueta y el estado de error. */
    children: ReactNode;
}) {
    const id = useId();
    const control = isValidElement(children)
        ? (children as ReactElement<ControlProps>)
        : null;

    return (
        <div className={cn('grid content-start gap-2', className)}>
            <Label htmlFor={id}>
                {label}
                {required && (
                    <span className="text-destructive" aria-hidden="true">
                        {' '}
                        *
                    </span>
                )}
            </Label>
            <div className="relative">
                {Icon && (
                    <Icon
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                )}
                {control
                    ? cloneElement(control, {
                          id,
                          'aria-invalid': error ? true : undefined,
                          className: cn(
                              'rounded-xl',
                              control.type !== Textarea && 'h-11',
                              Icon && 'pl-10',
                              control.props.className,
                          ),
                      })
                    : children}
            </div>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

type ControlProps = {
    id?: string;
    'aria-invalid'?: boolean;
    className?: string;
};

/** Lista desplegable de un catálogo; texto libre si la empresa no lo llenó. */
export function CatalogSelect({
    items,
    value,
    onChange,
    placeholder,
    ...control
}: ControlProps & {
    items: string[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}) {
    if (items.length === 0) {
        return (
            <Input
                {...control}
                value={value}
                maxLength={120}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
            />
        );
    }

    return (
        <NativeSelect
            {...control}
            value={value}
            onChange={(e) => onChange(e.target.value)}
        >
            <option value="">Selecciona…</option>
            {items.map((item) => (
                <option key={item} value={item}>
                    {item}
                </option>
            ))}
        </NativeSelect>
    );
}

/** Zona para elegir o arrastrar archivos, con la lista de los elegidos. */
export function FileDrop({
    files,
    accept,
    hint,
    error,
    onPick,
    onRemove,
}: {
    files: File[];
    accept: string;
    hint: string;
    error?: string;
    onPick: (files: File[]) => void;
    onRemove: (index: number) => void;
}) {
    const [over, setOver] = useState(false);

    return (
        <div className="grid gap-2">
            <p className="text-sm font-medium">Archivos adjuntos (opcional)</p>
            <label
                onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setOver(false);
                    onPick(Array.from(e.dataTransfer.files));
                }}
                className={cn(
                    'flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-6 text-center transition-colors focus-within:ring-[3px] focus-within:ring-ring/50 hover:border-primary/50 hover:bg-primary/5',
                    over && 'border-primary bg-primary/5',
                )}
            >
                <input
                    type="file"
                    multiple
                    className="sr-only"
                    accept={accept}
                    onChange={(e) => {
                        onPick(Array.from(e.target.files ?? []));
                        e.target.value = '';
                    }}
                />
                <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-(--panel-tint) text-(--panel-ink)">
                    <FileUp className="size-6" />
                </span>
                <span className="text-sm font-medium">
                    Haz clic para seleccionar o arrastra tus archivos aquí
                </span>
                <span className="text-xs text-muted-foreground">{hint}</span>
            </label>
            <InputError message={error} />
            {files.length > 0 && (
                <ul className="grid gap-2">
                    {files.map((f, i) => (
                        <li
                            key={`${f.name}-${i}`}
                            className="flex items-center justify-between gap-3 rounded-xl border bg-muted/40 px-3.5 py-2 text-xs"
                        >
                            <Paperclip
                                aria-hidden
                                className="size-4 shrink-0 text-(--panel-ink)"
                            />
                            <span className="min-w-0 flex-1 truncate font-medium">
                                {f.name}{' '}
                                <span className="font-normal text-muted-foreground">
                                    ({formatFileSize(f.size)})
                                </span>
                            </span>
                            <button
                                type="button"
                                aria-label={`Quitar ${f.name}`}
                                onClick={() => onRemove(i)}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-destructive hover:underline"
                            >
                                <X className="size-3.5" />
                                Quitar
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function SummaryCard({
    title,
    icon: Icon,
    onEdit,
    rows,
    className,
    children,
}: {
    title: string;
    icon: LucideIcon;
    onEdit: () => void;
    rows: [label: string, value: string][];
    className?: string;
    children?: ReactNode;
}) {
    return (
        <section className={cn('rounded-xl border p-4', className)}>
            <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                    <Icon aria-hidden className="size-4 text-(--panel-ink)" />
                    {title}
                </h3>
                <button
                    type="button"
                    onClick={onEdit}
                    aria-label={`Editar ${title}`}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                    <Pencil className="size-3" />
                    Editar
                </button>
            </div>
            <dl className="grid gap-1.5 text-sm">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3">
                        <dt className="shrink-0 text-muted-foreground">
                            {label}
                        </dt>
                        <dd className="min-w-0 text-right font-medium break-words">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
            {children}
        </section>
    );
}
