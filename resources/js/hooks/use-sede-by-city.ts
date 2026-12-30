import { useState } from 'react';

export type SedeOption = {
    value: number;
    label: string;
    city?: string | null;
};

/** Grupo de las sedes a las que la empresa no les puso ciudad. */
export const NO_CITY = '-';

const cityOf = (sede: SedeOption) => sede.city || NO_CITY;

/**
 * Elegir una sede en dos pasos: primero la ciudad y luego solo las sedes de
 * esa ciudad. Lo usan el portal, la encuesta y el panel. Si ninguna sede
 * tiene ciudad, «usesCities» es falso y se elige la sede directamente.
 */
export function useSedeByCity(
    sedes: SedeOption[],
    initial = '',
    onChange?: (value: string) => void,
) {
    const usesCities = sedes.some((s) => s.city);
    const cities = [...new Set(sedes.map(cityOf))].sort((a, b) =>
        a === NO_CITY ? 1 : b === NO_CITY ? -1 : a.localeCompare(b),
    );
    const start =
        sedes.find((s) => String(s.value) === initial) ??
        (sedes.length === 1 ? sedes[0] : undefined);
    const [city, setCity] = useState(
        start ? cityOf(start) : cities.length === 1 ? cities[0] : '',
    );
    const [sede, setSede] = useState(start ? String(start.value) : '');

    const chooseSede = (value: string) => {
        setSede(value);
        onChange?.(value);
    };

    const chooseCity = (next: string) => {
        const inCity = sedes.filter((s) => cityOf(s) === next);
        setCity(next);
        // Una sola sede en la ciudad: queda elegida.
        chooseSede(inCity.length === 1 ? String(inCity[0].value) : '');
    };

    return {
        usesCities,
        cities,
        city,
        sede,
        options: usesCities ? sedes.filter((s) => cityOf(s) === city) : sedes,
        /** Falta la ciudad: todavía no se puede elegir la sede. */
        needsCity: usesCities && city === '',
        chooseCity,
        chooseSede,
    };
}
