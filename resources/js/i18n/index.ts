import { usePage } from '@inertiajs/react';
import { useCallback } from 'react';
import en from './en';
import es from './es';
import ptBR from './pt-BR';

/**
 * Traducciones del portal público. Cada empresa tiene un idioma
 * (panel central → Empresa → General → «Idioma del portal») y el portal
 * se muestra en ese idioma. El panel administrativo sigue en español.
 *
 * Para agregar un idioma: crea su archivo (copia de en.ts), súmalo a
 * DICTIONARIES y a HTML_LOCALES, y agrégalo en App\Support\Locales.
 */
export type MessageKey = keyof typeof es;
export type Dictionary = Record<MessageKey, string>;
export type Translate = (
    key: MessageKey,
    vars?: Record<string, string | number>,
) => string;

const DICTIONARIES: Record<string, Dictionary> = {
    es,
    pt_BR: ptBR,
    en,
};

const HTML_LOCALES: Record<string, string> = {
    es: 'es-CO',
    pt_BR: 'pt-BR',
    en: 'en-US',
};

/** Código para fechas y números (Intl): 'es-CO', 'pt-BR', 'en-US'. */
export function htmlLocale(locale: string): string {
    return HTML_LOCALES[locale] ?? HTML_LOCALES.es;
}

export function isMessageKey(value: string): value is MessageKey {
    return value in es;
}

export function translate(
    locale: string,
    key: MessageKey,
    vars?: Record<string, string | number>,
): string {
    const text: string =
        DICTIONARIES[locale]?.[key] ?? es[key] ?? (key as string);

    if (!vars) {
        return text;
    }

    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in vars ? String(vars[name]) : match,
    );
}

/**
 * Plazo de respuesta en palabras: «15 días hábiles», «24 horas»…
 * (unidad: business_days, calendar_days u hours).
 */
export function slaText(t: Translate, days: number, unit?: string): string {
    const key: MessageKey =
        unit === 'hours'
            ? 'common.hours'
            : unit === 'calendar_days'
              ? 'common.calendar_days'
              : 'common.business_days';

    return t(key, { days });
}

/** Idioma del portal de la empresa actual ('es' si no hay empresa). */
export function useLocale(): string {
    const { tenant } = usePage().props;

    return (tenant as { locale?: string } | null)?.locale ?? 'es';
}

/** Traductor para los componentes del portal: t('nav.home'). */
export function useT(): Translate {
    const locale = useLocale();

    return useCallback<Translate>(
        (key, vars) => translate(locale, key, vars),
        [locale],
    );
}
