import {
    FileText,
    Frown,
    Gavel,
    Globe,
    Heart,
    Lightbulb,
    Mail,
    Mailbox,
    Megaphone,
    MessageCircleQuestion,
    MessageSquareText,
    Scale,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Ícono y color de cada tipo de solicitud, igual en todo el panel. */
const TYPES: Record<string, { icon: LucideIcon; className: string }> = {
    peticion: {
        icon: MessageCircleQuestion,
        className:
            'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    },
    derecho_peticion: {
        icon: Scale,
        className:
            'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300',
    },
    queja: {
        icon: Frown,
        className:
            'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    },
    reclamo: {
        icon: Megaphone,
        className:
            'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    },
    sugerencia: {
        icon: Lightbulb,
        className:
            'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    },
    felicitacion: {
        icon: Heart,
        className:
            'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    },
    tutela: {
        icon: Gavel,
        className:
            'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    },
};

const OTHER = {
    icon: MessageSquareText,
    className: 'bg-muted text-muted-foreground',
};

export function TypeIcon({
    type,
    className,
}: {
    type: string;
    className?: string;
}) {
    const { icon: Icon, className: look } = TYPES[type] ?? OTHER;

    return (
        <span
            aria-hidden
            className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-xl [&>svg]:size-[52%]',
                look,
                className,
            )}
        >
            <Icon />
        </span>
    );
}

const CHANNELS: Record<string, LucideIcon> = {
    web: Globe,
    buzon: Mailbox,
    correo: Mail,
    radicado_escrito: FileText,
};

/** Ícono del medio por el que llegó (página web, buzón, correo, escrito). */
export function ChannelIcon({
    channel,
    className,
}: {
    channel?: string | null;
    className?: string;
}) {
    const Icon = CHANNELS[channel ?? ''] ?? MessageSquareText;

    return <Icon aria-hidden className={cn('size-4 shrink-0', className)} />;
}
