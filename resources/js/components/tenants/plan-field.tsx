import { Palette } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';

const LABELS: Record<string, string> = {
    basico: 'Básico',
    profesional: 'Profesional',
    empresarial: 'Empresarial',
};

export const planLabel = (plan: string) => LABELS[plan] ?? plan;

/** Plan de la empresa. Muestra los colores que trae, si trae. */
export function PlanField({
    plans,
    planColors = {},
    defaultValue,
    isNew = false,
    error,
}: {
    plans: string[];
    planColors?: Record<string, string[]>;
    defaultValue: string;
    isNew?: boolean;
    error?: string;
}) {
    const [plan, setPlan] = useState(defaultValue);
    const colors = planColors[plan] ?? [];

    return (
        <div className="grid content-start gap-2">
            <Label htmlFor="plan">Plan</Label>
            <NativeSelect
                id="plan"
                name="plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
            >
                {plans.map((p) => (
                    <option key={p} value={p}>
                        {planLabel(p)}
                    </option>
                ))}
            </NativeSelect>
            {colors.length > 0 && (
                <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
                    <span aria-hidden className="flex -space-x-1.5">
                        {colors.map((c) => (
                            <span
                                key={c}
                                className="size-6 rounded-full border-2 border-card shadow-xs"
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </span>
                    <p className="text-xs text-muted-foreground">
                        <Palette className="mr-1 inline size-3.5" />
                        {isNew
                            ? 'La empresa nace con la paleta Momentum Salud.'
                            : 'Trae la paleta Momentum Salud. Se aplica solo si la empresa aún tiene los colores de fábrica.'}{' '}
                        Puedes cambiarla en Diseño.
                    </p>
                </div>
            )}
            <InputError message={error} />
        </div>
    );
}
