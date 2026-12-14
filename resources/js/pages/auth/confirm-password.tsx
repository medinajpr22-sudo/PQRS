import { Form, Head, usePage } from '@inertiajs/react';
import InputError from '@/components/input-error';
import {
    AuthDivider,
    MicrosoftLoginButton,
} from '@/components/microsoft-login-button';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/password/confirm';
import {
    index as confirmOptions,
    store as confirmStore,
} from '@/actions/Laravel/Passkeys/Http/Controllers/PasskeyConfirmationController';
import PasskeyVerify from '@/components/passkey-verify';

type Props = {
    /** Puede confirmar con su cuenta de Microsoft. */
    microsoftConfirm?: boolean;
    /** Con «Solo Microsoft» no tiene contraseña. */
    passwordAllowed?: boolean;
};

export default function ConfirmPassword({
    microsoftConfirm = false,
    passwordAllowed = true,
}: Props) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;

    return (
        <>
            <Head title="Confirmar contraseña" />

            {microsoftConfirm && (
                <>
                    <MicrosoftLoginButton href="/auth/microsoft/confirmar" />
                    <AuthDivider>o con llave de acceso{passwordAllowed ? ' o contraseña' : ''}</AuthDivider>
                </>
            )}

            <PasskeyVerify
                routes={{
                    options: confirmOptions(),
                    submit: confirmStore(),
                }}
                label="Confirmar con llave de acceso"
                loadingLabel="Confirmando…"
                separator={passwordAllowed ? 'O confirma con tu contraseña' : ''}
            />

            {!passwordAllowed && (
                <InputError message={errors.password} className="mt-4" />
            )}

            {passwordAllowed && (
            <Form {...store.form()} resetOnSuccess={['password']}>
                {({ processing, errors }) => (
                    <div className="space-y-6">
                        <div className="grid gap-2">
                            <Label htmlFor="password">Contraseña</Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                placeholder="Contraseña"
                                autoComplete="current-password"
                                autoFocus
                            />

                            <InputError message={errors.password} />
                        </div>

                        <div className="flex items-center">
                            <Button
                                className="w-full"
                                disabled={processing}
                                data-test="confirm-password-button"
                            >
                                {processing && <Spinner />}
                                Confirmar contraseña
                            </Button>
                        </div>
                    </div>
                )}
            </Form>
            )}
        </>
    );
}

ConfirmPassword.layout = {
    title: 'Confirma tu contraseña',
    description:
        'Vas a entrar a una zona protegida. Por seguridad, confirma tu contraseña para continuar.',
};
