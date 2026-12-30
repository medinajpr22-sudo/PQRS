import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { NO_CITY, useSedeByCity } from '@/hooks/use-sede-by-city';
import type { SedeOption } from '@/hooks/use-sede-by-city';
import { useT } from '@/i18n';

export type PortalSede = SedeOption;

/**
 * Sede del formulario público: primero la ciudad y luego solo las sedes de
 * esa ciudad. Si ninguna sede tiene ciudad, se elige la sede directamente.
 * Con «name» el valor viaja en el formulario; con «onChange» lo recibe el padre.
 */
export function SedePicker({
    sedes,
    label,
    placeholder,
    initial = '',
    name,
    onChange,
    error,
    required = false,
}: {
    sedes: PortalSede[];
    label: string;
    placeholder: string;
    /** Sede ya elegida (p. ej. la del enlace o QR de la encuesta). */
    initial?: string;
    name?: string;
    onChange?: (value: string) => void;
    error?: string;
    required?: boolean;
}) {
    const t = useT();
    const {
        usesCities,
        cities,
        city,
        sede,
        options,
        needsCity,
        chooseCity,
        chooseSede,
    } = useSedeByCity(sedes, initial, onChange);

    const mark = required && (
        <span className="text-red-600" aria-hidden="true">
            {' '}
            *
        </span>
    );

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            {usesCities && (
                <div className="grid content-start gap-2">
                    <Label htmlFor="sede_city">
                        <span>
                            {t('sede.city')}
                            {mark}
                        </span>
                    </Label>
                    <NativeSelect
                        id="sede_city"
                        value={city}
                        required
                        aria-invalid={!!error && city === ''}
                        onChange={(e) => chooseCity(e.target.value)}
                    >
                        <option value="" disabled>
                            {t('sede.city_placeholder')}
                        </option>
                        {cities.map((c) => (
                            <option key={c} value={c}>
                                {c === NO_CITY ? t('sede.city_other') : c}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
            )}
            <div className="grid content-start gap-2">
                <Label htmlFor="sede_id">
                    <span>
                        {label}
                        {mark}
                    </span>
                </Label>
                <NativeSelect
                    id="sede_id"
                    name={name}
                    value={sede}
                    required
                    disabled={needsCity}
                    aria-invalid={!!error}
                    data-invalid={!!error}
                    onChange={(e) => chooseSede(e.target.value)}
                >
                    <option value="" disabled>
                        {needsCity ? t('sede.city_first') : placeholder}
                    </option>
                    {options.map((s) => (
                        <option key={s.value} value={String(s.value)}>
                            {s.label}
                        </option>
                    ))}
                </NativeSelect>
                <InputError message={error} />
            </div>
        </div>
    );
}
