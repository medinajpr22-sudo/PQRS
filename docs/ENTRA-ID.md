# Iniciar sesión con Microsoft (Entra ID)

Agrega el botón **«Iniciar sesión con Microsoft»** en el login del panel central y en el del panel de cada empresa.

- Solo entran usuarios que **ya existen** en la plataforma con el mismo correo de su cuenta de Microsoft (no se crean usuarios). En las empresas, además, el usuario debe estar activo.
- Microsoft siempre vuelve al **dominio central** (`<APP_URL>/auth/microsoft/callback`). Si el inicio empezó en una empresa, el dominio central le entrega a esa empresa un pase cifrado de un solo uso (2 minutos, mismo navegador). Así basta con registrar **una sola** URL de retorno, aunque haya muchas empresas con dominios distintos.
- El correo se obtiene de Microsoft Graph (`/me`: `mail` o, si está vacío, `userPrincipalName`).
- El MFA lo aplica Microsoft. Entrar con Microsoft no pide el código de doble factor de la app, y en el panel central cuenta como contraseña confirmada (por 3 horas) para las páginas que la piden.

## 1. Registro de la aplicación en Entra ID

Puedes usar el mismo registro que ya envía los correos (`MICROSOFT_GRAPH_*`) o crear uno nuevo.

1. **Entra ID → Registros de aplicaciones →** la app (o **Nuevo registro**).
2. **Tipos de cuenta admitidos:**
   - *Solo este directorio* → entran solo cuentas de tu organización.
   - *Cuentas de cualquier directorio organizativo (multiinquilino)* → si las empresas cliente tienen su propio Microsoft 365. Usa `MICROSOFT_LOGIN_TENANT=organizations`.
3. **Autenticación → Agregar una plataforma → Web**, con las URL de redirección:
   - Desarrollo: `http://localhost:8000/auth/microsoft/callback`
   - Producción: `https://<dominio-central>/auth/microsoft/callback`
4. **Permisos de API → Microsoft Graph → Permisos delegados:** `openid`, `profile`, `email`, `User.Read` → **Conceder consentimiento de administrador**.
5. **Certificados y secretos:** crea un secreto (si es un registro nuevo) y copia su **valor**.

## 2. Variables de entorno (`.env`)

```env
MICROSOFT_LOGIN_ENABLED=true
# Opcionales: si no se ponen, usa las de MICROSOFT_GRAPH_*
MICROSOFT_LOGIN_TENANT=<id del directorio u organizations>
MICROSOFT_LOGIN_CLIENT_ID=
MICROSOFT_LOGIN_CLIENT_SECRET=
# Opcional: por defecto <APP_URL>/auth/microsoft/callback
MICROSOFT_LOGIN_REDIRECT_URI=
```

Después: `php artisan config:clear` (o `php artisan optimize` en producción).

## 3. Probar

1. Crea el usuario (super administrador o usuario de la empresa) con el mismo correo de su cuenta de Microsoft.
2. Abre el login y pulsa **Iniciar sesión con Microsoft**.

Si el correo no tiene usuario, se ve: *«Tu cuenta de Microsoft no tiene acceso a esta plataforma…»*. Los intentos sin usuario quedan en el log (`Inicio con Microsoft sin usuario`).

> `APP_URL` debe ser el dominio central exacto (con `https://` en producción); la URL de retorno se arma con él.
