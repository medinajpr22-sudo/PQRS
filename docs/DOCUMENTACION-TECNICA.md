# Documentación técnica · Portal PQRSF

Para el equipo que revisa, publica o mantiene la aplicación. Revisada el 30 de diciembre de 2026.

- **Publicar en un servidor:** [deploy/PRODUCCION.md](../deploy/PRODUCCION.md)
- **Correo con Microsoft 365:** [correo-microsoft-365.md](correo-microsoft-365.md)
- **Ingreso con Microsoft:** [ENTRA-ID.md](ENTRA-ID.md)

## 1. Qué es

Aplicación web para recibir y responder peticiones, quejas, reclamos, sugerencias y felicitaciones de varias empresas. Cada empresa tiene su propia base de datos, su subdominio y su diseño.

| Parte | Dirección | Quién entra |
|---|---|---|
| Panel central | `pqrs.tudominio.com` | Super administrador |
| Portal público | `empresa.pqrs.tudominio.com` | Ciudadanos, sin cuenta |
| Panel de la empresa | `empresa.pqrs.tudominio.com/admin` | Administrador y agentes |

## 2. Tecnologías y versiones

Las versiones exactas están fijadas en `composer.lock` y `package-lock.json`.

### Servidor

| Tecnología | Versión | Para qué |
|---|---|---|
| PHP (FPM) | 8.5 (mínimo 8.4.1) | Lenguaje de la aplicación |
| Laravel | 13.50.0 | Framework |
| PostgreSQL | 17 | Base central y una por empresa |
| nginx | 1.22 (en la imagen) | Servidor web dentro del contenedor |
| Docker + Compose | Compose 2.24 o superior | Ejecución |
| stancl/tenancy | 3.10.1 | Separación por empresa |
| Laravel Fortify | 1.45.0 | Ingreso y doble factor del panel central |
| Laravel Passkeys | 0.3.1 | Llaves de acceso del panel central |
| Inertia (Laravel) | 3.7.0 | Une Laravel con React |
| OpenSpout | 5.20.2 | Leer y crear archivos de Excel |
| ALTCHA | 2.3.0 | «No soy un robot», sin servicios externos |

### Pantallas

| Tecnología | Versión | Para qué |
|---|---|---|
| React | 19.3.1 | Interfaz |
| Inertia (React) | 3.11.0 | Navegación |
| TypeScript | 5.9.3 | Lenguaje |
| Tailwind CSS | 4.3.5 | Estilos |
| Radix UI, Lucide | ver `package.json` | Componentes e íconos |
| Mammoth | 1.13.1 | Vista previa de Word |
| qrcode | 1.5.4 | QR de las encuestas |
| Node.js | 22 | Solo para compilar; no corre en el servidor |

### Calidad

Pest 5.3.7 (pruebas), Larastan 3.15.0 (análisis de PHP), Pint 1.32.3 (formato) y `tsc` (tipos).

## 3. Cómo funciona por dentro

```
Navegador ─HTTPS─► nginx del servidor ─► web (nginx + PHP) ─► PostgreSQL
                                          │ deja el correo en la cola
                                          ▼
                                        worker ─► Microsoft Graph ─► destinatario
```

- **web:** atiende las páginas y, al arrancar, aplica las migraciones.
- **worker:** envía los correos. **Si está detenido, no sale ninguno**; quedan esperando en la cola.
- **db:** PostgreSQL, sin puertos publicados.

### Dónde está cada cosa

| Carpeta o archivo | Contenido |
|---|---|
| `routes/tenant.php`, `routes/web.php` | Direcciones de las empresas y del panel central |
| `app/Http/Controllers/Tenant` | Portal público y, en `Admin`, panel de la empresa |
| `app/Http/Controllers/Central` | Panel del super administrador |
| `app/Services/PqrsService.php` | Reglas de negocio: radicar, asignar, responder, trasladar, cerrar |
| `app/Services/PqrsFormRules.php`, `PqrsRegistrationRules.php` | Validación del portal y del registro interno |
| `app/Support/Sla.php`, `BusinessDays.php` | Plazos, días hábiles y festivos |
| `app/Support/HealthSetup.php` | Sedes y configuración de Salud Renal |
| `app/Policies/PqrsPolicy.php` | Qué solicitudes ve cada usuario |
| `app/Notifications`, `app/Mail` | Correos y envío con Microsoft Graph |
| `resources/js/pages` | Pantallas |
| `database/migrations`, `database/migrations/tenant` | Tablas de la base central y de cada empresa |
| `config/pqrs.php` | Adjuntos, correo, festivos y seguridad |

## 4. Roles y permisos

| Acción | Super administrador | Administrador de empresa | Agente |
|---|---|---|---|
| Crear empresas, usuarios y sedes | Sí | No | No |
| Catálogos, plazos, colores y correos | Sí | No | No |
| Ver solicitudes | Todas, en listado | Todas las de su empresa | Solo las de sus sedes |
| Registrar solicitudes | No | En cualquier sede | Solo en sus sedes |
| Responder, reclasificar y trasladar | No | Sí | Si es el responsable o está libre |
| Asignar a otra persona | No | Sí | No: solo tomar una libre o soltar la suya |
| Descargar Excel e informe FO-127 | Sí | Sí | No |
| Resultados y QR de encuestas | No | Todas las sedes | Solo sus sedes |
| Preguntas de la encuesta | Sí | Sí | No |
| Eliminar solicitudes | Sí, con motivo y registro | No | No |

Para un agente, una solicitud de otra sede responde «no encontrado» (404), igual que si no existiera. Lo comprueba la prueba `each role reaches only its own screens and data`.

## 5. Correos: cuándo salen

| Situación | Quién lo recibe |
|---|---|
| Se radica en el portal o se registra en el panel | El peticionario, **si se escribió su correo** |
| Se responde, o se registra ya respondida | El peticionario, **si se escribió su correo** |
| Llega o se traslada una solicitud | Los agentes activos de la sede; si no hay, los administradores |
| Se asigna a otra persona | El nuevo responsable |
| Se cierra **sin** respuesta, se reclasifica o se agrega una nota | Nadie |

- Una solicitud **anónima y sin correo no genera correo al ciudadano**. En el portal recibe un código para consultarla.
- El portal envía máximo 3 acuses al día por dirección (`PQRS_MAIL_ACKS_PER_ADDRESS`), para que un robot no llene el buzón de otra persona. Las respuestas y lo registrado desde el panel no tienen ese tope.
- Salen máximo 20 por minuto (`PQRS_MAIL_PER_MINUTE`); el resto espera. Si Microsoft falla, se reintenta durante una semana.
- El logo viaja dentro del correo si es PNG, JPG o GIF y pesa hasta 300 KB. Si pesa más, se enlaza.

## 6. Seguridad

| Tema | Cómo está |
|---|---|
| Separación de empresas | Una base de datos, una carpeta de adjuntos y una sesión por empresa |
| Contraseñas | Cifradas con bcrypt; en producción, 12 caracteres o más y se rechazan las filtradas |
| Panel central | Doble factor, llaves de acceso y confirmación de contraseña en las zonas delicadas |
| Intentos de ingreso | 5 por minuto por correo y conexión, 20 por conexión |
| Usuarios desactivados | Pierden el acceso de inmediato |
| Formulario público | «No soy un robot», campo trampa y tope de envíos |
| Consulta pública | Exige radicado y correo (o código), limita los intentos y dura 30 minutos |
| Adjuntos | Fuera de la carpeta pública; solo PDF, JPG, PNG, DOCX y XLSX; 5 MB por archivo y 10 MB en total |
| Navegador | Política de contenido (CSP), protección contra marcos ajenos, `nosniff` y HSTS |
| Sesiones | Cifradas, con cookie segura; duran 120 minutos sin uso |
| Base de datos | Sin puertos publicados; la app usa un usuario que no es superusuario |
| Trazabilidad | Historial de cada solicitud y registro de descargas y eliminaciones |
| Secretos | Solo en `.env.docker`, fuera de Git, de la imagen y del paquete de despliegue |

### Revisión del 30 de diciembre de 2026

- `composer audit`: había avisos de seguridad en Laravel, Guzzle, OpenSpout y otras. Se actualizaron y quedó **sin avisos**.
- `npm audit --omit=dev`: **sin avisos**.
- `npm audit` completo: un aviso crítico en `vite-plus` 1.4.0, la herramienta de compilación. No queda en la imagen final. No use `npm run dev` expuesto a una red; actualizarla exige cambiar también otras piezas.

### Lo que falta decidir o mejorar

1. **Doble factor para agentes y administradores de empresa.** Hoy solo lo tiene el panel central. Mientras tanto, conviene el ingreso con Microsoft, que aplica el doble factor de la organización.
2. **Usuarios compartidos por sede.** El historial muestra la sede, no la persona que respondió.
3. **Antivirus para los adjuntos.** La app limita los tipos de archivo, pero no los analiza.
4. **Cifrado del disco y de los respaldos.** Hay datos de salud; se resuelve en el servidor.
5. **Tiempo de conservación** de solicitudes y adjuntos (Ley 1581 de 2012). La app no borra nada sola.

## 7. Estado del código

**Bien:** los controladores son cortos, las reglas están en servicios, no hay consultas armadas con texto del usuario y las pruebas cubren los flujos principales.

**Para mejorar, sin urgencia:**

- `pqrs/create.tsx` y `pqrs/show.tsx` pasan de 1.800 líneas: conviene dividirlos por secciones.
- `PqrsService.php` pasa de 1.000 líneas: se puede separar el registro, la asignación y los estados.
- Larastan reporta unos 120 avisos de tipos. En la revisión no se encontró que causaran fallas, pero hacen fallar `composer ci:check`, que corre en GitHub.

## 8. Comprobaciones para quien desarrolla

```bash
php artisan storage:link   # sin este enlace fallan las pruebas del logo en los correos
php artisan test
vendor/bin/pint --test
vendor/bin/phpstan analyse
npm run types:check
composer audit && npm audit --omit=dev
```

Cada cambio de versión debería pasar por estas comprobaciones antes de publicarse.
