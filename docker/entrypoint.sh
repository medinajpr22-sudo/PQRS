#!/usr/bin/env bash
# Arranque del contenedor de Portal PQRS.
#   CONTAINER_ROLE=web        nginx + PHP-FPM (por defecto)
#   CONTAINER_ROLE=worker     cola de correos (queue:work)
#   CONTAINER_ROLE=scheduler  tareas programadas (schedule:work)
#   RUN_MIGRATIONS=true       migra base central y empresas al arrancar (solo web)
set -euo pipefail
cd /var/www/html

as_www() { su -s /bin/bash www-data -c "$*"; }

# El volumen de storage puede venir vacío: crea la estructura y da permisos.
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views \
         storage/logs storage/app/public bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

if [ -z "${APP_KEY:-}" ]; then
  echo "ERROR: falta APP_KEY. Genera una con: docker run --rm app-pqrs php artisan key:generate --show" >&2
  exit 1
fi

# Espera a PostgreSQL
if [ "${DB_CONNECTION:-pgsql}" = "pgsql" ]; then
  echo "==> Esperando a PostgreSQL en ${DB_HOST:-127.0.0.1}:${DB_PORT:-5432}…"
  for i in $(seq 1 60); do
    pg_isready -h "${DB_HOST:-127.0.0.1}" -p "${DB_PORT:-5432}" -U "${DB_USERNAME:-pqrs}" -q && break
    sleep 2
    [ "$i" = 60 ] && { echo "ERROR: PostgreSQL no responde" >&2; exit 1; }
  done
fi

ROLE="${CONTAINER_ROLE:-web}"

# Borra cachés de una versión anterior. Con CACHE_STORE=database, en una
# base nueva la tabla «cache» aún no existe: no es un error.
as_www "php artisan optimize:clear" >/dev/null 2>&1 \
  || as_www "php artisan config:clear && php artisan route:clear && php artisan view:clear" >/dev/null 2>&1 \
  || true

# También en el worker: los correos buscan ahí el logo de la empresa.
[ -L public/storage ] || as_www "php artisan storage:link" || true

if [ "$ROLE" = "web" ]; then
  # Primero las tablas (cache, sesiones, colas…) y después las cachés.
  if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    echo "==> Migraciones…"
    as_www "php artisan migrate --force"
    as_www "php artisan tenants:migrate --force" 2>/dev/null \
      || as_www "php artisan tenants:migrate" || echo "  (sin empresas aún)"
    if [ ! -f storage/.seeded ]; then
      as_www "php artisan db:seed --force" && touch storage/.seeded
    fi
  fi
fi

# Cachés con las variables de entorno del contenedor
as_www "php artisan optimize"

# Permite «docker run … app-pqrs php artisan algo»
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

case "$ROLE" in
  web)
    exec /usr/bin/supervisord -n -c /etc/supervisor/supervisord.conf ;;
  worker)
    exec su -s /bin/bash www-data -c "php artisan queue:work --sleep=3 --tries=3 --max-time=3600" ;;
  scheduler)
    exec su -s /bin/bash www-data -c "php artisan schedule:work" ;;
  *)
    echo "CONTAINER_ROLE desconocido: $ROLE" >&2; exit 1 ;;
esac
