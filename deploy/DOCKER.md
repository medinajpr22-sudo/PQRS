# Portal PQRS con Docker

> **Para publicar en un servidor propio sigue [PRODUCCION.md](PRODUCCION.md)** (HTTPS, cortafuegos, base sin puertos, túneles SSH, respaldos y super administrador).

Una sola imagen (`Dockerfile`) sirve para todo; el papel lo define `CONTAINER_ROLE`:

| Rol | Qué corre | Notas |
|---|---|---|
| `web` (defecto) | nginx + PHP-FPM en el puerto **8080** | Migra la base central y las empresas al arrancar (`RUN_MIGRATIONS=true`) |
| `worker` | `queue:work` | **Sin él no salen los correos** |
| `scheduler` | `schedule:work` | Opcional (hoy no hay tareas programadas) |

Datos que hay que conservar (volúmenes): `/var/www/html/storage` (adjuntos de cada empresa en `storage/tenant*`) y la base PostgreSQL (`pqrs` + una `tenant_<id>` por empresa).

## 1. Probar en tu PC

```bash
cd ~/Documentos/app-pqrs
cp docker/env.docker.example .env.docker   # si aún no tienes .env.docker
docker compose build
docker compose run --rm --no-deps web php artisan key:generate --show   # pega el resultado en APP_KEY
openssl rand -base64 32                                                  # → PASSKEYS_USER_HANDLE_SECRET
nano .env.docker        # contraseñas y correo (en local: SESSION_SECURE_COOKIE=false, APP_URL=http://localhost:8080, CENTRAL_DOMAINS=localhost)
docker compose up -d
docker compose logs -f web
docker compose exec web php artisan pqrs:super-admin   # tu usuario (no hay uno por defecto)
```

- Panel central: <http://localhost:8080>
- Empresas: crea la empresa con dominio `empresa.localhost` y ábrela en <http://empresa.localhost:8080> (los navegadores resuelven `*.localhost` solos).

Comandos útiles:
```bash
docker compose exec web php artisan about
docker compose exec web php artisan pqrs:probar-correo tu@correo.com
docker compose exec web php artisan tenants:list
docker compose exec -u www-data web php artisan pqrs:configurar-salud <id-empresa>               # matriz PQRS-F: sedes, EPS, plazos, catálogos y encuesta
docker compose exec -u www-data web php artisan pqrs:configurar-salud <id-empresa> --recalcular  # además recalcula el vencimiento de las abiertas
docker compose exec -u www-data web php artisan pqrs:configurar-salud <id-empresa> --solo-sedes --quitar-otras  # solo las sedes: las crea o renombra y quita las que no están en la lista
docker compose down            # detiene (los datos quedan en los volúmenes)
```

> La fuente Circe Rounded (`resources/fonts/*.otf`) entra al build si está en tu carpeta y queda dentro de `public/build`. Si construyes desde git (CI), no estará y se usa la fuente del sistema.

## 2. Subir la imagen a un registro (Azure Container Registry)

```bash
az acr login --name <tuacr>
docker build -t <tuacr>.azurecr.io/app-pqrs:1.0.0 .
docker push <tuacr>.azurecr.io/app-pqrs:1.0.0
```

## 3. Correr en la nube (ej. Azure Container Apps)

- **App `pqrs-web`**: imagen anterior, ingress externo puerto **8080**, `CONTAINER_ROLE=web`. Dominio propio + certificado para `pqrs.tudominio.com` **y** `*.pqrs.tudominio.com` (una empresa por subdominio).
- **App `pqrs-worker`**: misma imagen, sin ingress, `CONTAINER_ROLE=worker`, `RUN_MIGRATIONS=false`, 1 réplica.
- **Storage**: monta un recurso compartido de Azure Files en `/var/www/html/storage` en **ambas** apps (el worker adjunta archivos a los correos).
- **Base de datos**: Azure Database for PostgreSQL – Flexible Server. El usuario de la app necesita poder crear bases (`CREATEDB`); pon `DB_SSLMODE=require`.
- Variables: las de `.env.docker.example`, con `APP_URL=https://pqrs.tudominio.com`, `CENTRAL_DOMAINS=pqrs.tudominio.com`, `SESSION_SECURE_COOKIE=true`, `TRUSTED_PROXIES=*`. Los secretos (`APP_KEY`, `DB_PASSWORD`, `MICROSOFT_GRAPH_CLIENT_SECRET`, `PASSKEYS_USER_HANDLE_SECRET`) como *secrets* de Container Apps.
- Si escalas `pqrs-web` a varias réplicas, deja `RUN_MIGRATIONS=true` solo en una revisión o corre la migración como *job*.

## Iniciar sesión con Microsoft

1. En Azure → Entra ID → *Registros de aplicaciones* → tu app → *Autenticación* → plataforma **Web**, agrega la URL de retorno `<APP_URL>/auth/microsoft/callback` (local: `http://localhost:8080/auth/microsoft/callback`; producción: `https://pqrs.tudominio.com/auth/microsoft/callback`). Una sola URL sirve para el panel central y todas las empresas.
2. En `.env.docker`: `MICROSOFT_LOGIN_ENABLED=true` (usa `MICROSOFT_GRAPH_CLIENT_ID/SECRET/TENANT_ID` si no pones los `MICROSOFT_LOGIN_*`).
3. `docker compose up -d` (recrea los contenedores con las variables nuevas).

## Actualizar

```bash
docker build -t <tuacr>.azurecr.io/app-pqrs:1.0.1 . && docker push <tuacr>.azurecr.io/app-pqrs:1.0.1
# Cambia la imagen de pqrs-web y pqrs-worker; web migra al arrancar.
```
En local: `docker compose up -d --build`.

Al arrancar, `web` corre solo `migrate` (base central) y `tenants:migrate` (una base por empresa), así que las tablas nuevas (encuestas, forma de ingreso de los super administradores…) se crean solas. No hace falta `npm install` ni `npm run build` en el servidor: la imagen ya trae el frontend compilado.

## Respaldos

```bash
docker compose exec db sh -c 'for db in $(psql -U "$POSTGRES_USER" -Atc "SELECT datname FROM pg_database WHERE datname=current_database() OR datname LIKE '\''tenant_%'\''"); do pg_dump -U "$POSTGRES_USER" -Fc "$db" > /tmp/$db.dump; done'
docker run --rm -v app-pqrs_pqrs-storage:/s -v "$PWD":/b alpine tar czf /b/storage-$(date +%F).tar.gz -C /s .
```
