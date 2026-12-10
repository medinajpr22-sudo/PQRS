import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Campo «Código» de la sede (va en el radicado si la empresa usa el formato por sede). */
export function SedeCodeField({
    id,
    defaultValue,
    error,
}: {
    id: string;
    defaultValue?: string | null;
    error?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>Código (opcional)</Label>
            <Input
                id={id}
                name="code"
                maxLength={10}
                defaultValue={defaultValue ?? ''}
                placeholder="Ej.: 33"
                className="w-32 uppercase"
                autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
                Letras y números. Si la empresa numera los radicados por sede,
                queda así: PQRS-33-2026-0019.
            </p>
            <InputError message={error} />
        </div>
    );
}
