#!/usr/bin/env bash
# Respaldo diario del Portal PQRS (base central + una base por empresa +
# adjuntos). Correr en el servidor, desde la carpeta del proyecto:
#
#   ./deploy/backup.sh                 (guarda en ./backups/AAAA-MM-DD)
#   BACKUP_DIR=/srv/respaldos ./deploy/backup.sh
#
# Cron (todos los días 2:15 a. m.):
#   15 2 * * * cd /opt/app-pqrs && ./deploy/backup.sh >> /var/log/pqrs-backup.log 2>&1
#
# Los respaldos tienen datos de pacientes: quedan solo para root (600) y
# hay que copiarlos FUERA del servidor (otro disco, Azure Blob, etc.).
# Con la base en otro servidor (túnel), corre este script allá: aquí solo
# respalda los adjuntos.
set -euo pipefail
umask 077

cd "$(dirname "$0")/.."
DEST="${BACKUP_DIR:-$PWD/backups}/$(date +%F)"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DEST"

if docker compose ps --status running --services | grep -qx db; then
  echo "==> Bases de datos"
  dbs=$(docker compose exec -T db sh -c \
    'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT datname FROM pg_database WHERE datname = current_database() OR datname LIKE '"'"'tenant%'"'"' ORDER BY 1"')
  for db in $dbs; do
    docker compose exec -T db sh -c "pg_dump -U \"\$POSTGRES_USER\" -Fc '$db'" > "$DEST/$db.dump"
    echo "    $db ($(du -h "$DEST/$db.dump" | cut -f1))"
  done
  # Usuarios y permisos del servidor (sin esto, restaurar exige recrearlos).
  docker compose exec -T db sh -c 'pg_dumpall -U "$POSTGRES_USER" --roles-only' > "$DEST/roles.sql"
else
  echo "==> Sin base local (túnel): respáldala en su servidor."
fi

echo "==> Adjuntos"
docker run --rm -v app-pqrs_pqrs-storage:/s:ro -v "$DEST":/b alpine \
  tar czf /b/storage.tar.gz -C /s --exclude=framework --exclude=logs .

chmod 600 "$DEST"/*
echo "==> Listo: $DEST"

# Borra respaldos de más de KEEP_DAYS días.
find "$(dirname "$DEST")" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
