#!/bin/sh
# Primer arranque de PostgreSQL (volumen vacío): crea el usuario de la app.
#
# POSTGRES_USER es el dueño del servidor (superusuario): solo para
# mantenimiento. La app entra con DB_USERNAME, que NO es superusuario: puede
# crear las bases de las empresas (CREATEDB) y es dueña de la base central,
# nada más. Si alguien sacara la contraseña de la app, no podría leer
# archivos del servidor, crear usuarios ni apagar la base.
#
# Ojo: la imagen de PostgreSQL «incluye» este archivo (no lo ejecuta aparte),
# así que aquí no se usa «exit» ni «set -e»: cortarían su propio arranque.

pqrs_app_user="${DB_USERNAME:-}"
pqrs_app_password="${DB_PASSWORD:-}"

if [ -z "$pqrs_app_user" ] || [ "$pqrs_app_user" = "$POSTGRES_USER" ]; then
  echo "AVISO: DB_USERNAME es igual a POSTGRES_USER: la app entrará como superusuario." >&2
  echo "       Usa usuarios distintos (ver docker/env.docker.example)." >&2
elif [ -z "$pqrs_app_password" ] || [ "$pqrs_app_password" = "${POSTGRES_PASSWORD:-}" ]; then
  echo "ERROR: DB_PASSWORD debe existir y ser distinta de POSTGRES_PASSWORD." >&2
  # Detiene la creación de la base: mejor fallar que dejarla insegura.
  false
else
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
       -v app_user="$pqrs_app_user" -v app_password="$pqrs_app_password" -v central_db="$POSTGRES_DB" <<'SQL'
CREATE ROLE :"app_user" WITH LOGIN CREATEDB NOSUPERUSER NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'app_password';
ALTER DATABASE :"central_db" OWNER TO :"app_user";
-- Nadie más que el dueño entra a la base de mantenimiento «postgres».
REVOKE ALL ON DATABASE postgres FROM PUBLIC;
SQL
  echo "Usuario de la app «$pqrs_app_user» creado (sin superusuario, con CREATEDB)."
fi

unset pqrs_app_user pqrs_app_password
