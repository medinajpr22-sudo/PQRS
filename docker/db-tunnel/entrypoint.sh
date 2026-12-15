#!/bin/sh
# Abre (y mantiene) el túnel: el puerto 5432 de este contenedor llega al
# PostgreSQL del otro servidor, cifrado por SSH.
set -eu

: "${TUNNEL_SSH_HOST:?Falta TUNNEL_SSH_HOST en .env.docker}"
: "${TUNNEL_SSH_USER:?Falta TUNNEL_SSH_USER en .env.docker}"
SSH_PORT="${TUNNEL_SSH_PORT:-22}"
REMOTE_HOST="${TUNNEL_DB_HOST:-127.0.0.1}"
REMOTE_PORT="${TUNNEL_DB_PORT:-5432}"

for f in id_ed25519 known_hosts; do
  [ -s "/keys/$f" ] || { echo "ERROR: falta docker/db-tunnel/keys/$f" >&2; exit 1; }
done

# ssh exige que la llave privada no la lea nadie más: copia con permisos 600
# para el usuario sin privilegios que abre el túnel.
mkdir -p /home/tunel/.ssh
cp /keys/id_ed25519 /home/tunel/.ssh/id_ed25519
cp /keys/known_hosts /home/tunel/.ssh/known_hosts
chown -R tunel:tunel /home/tunel
chmod 700 /home/tunel/.ssh
chmod 600 /home/tunel/.ssh/id_ed25519 /home/tunel/.ssh/known_hosts

echo "Túnel: ${TUNNEL_SSH_USER}@${TUNNEL_SSH_HOST}:${SSH_PORT} → ${REMOTE_HOST}:${REMOTE_PORT}"

# StrictHostKeyChecking=yes: si el servidor no es el que dice known_hosts
# (suplantación), no se conecta.
exec su -s /bin/sh tunel -c "exec autossh -M 0 -N \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -o ExitOnForwardFailure=yes -o BatchMode=yes \
  -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/home/tunel/.ssh/known_hosts \
  -o IdentitiesOnly=yes -i /home/tunel/.ssh/id_ed25519 \
  -p ${SSH_PORT} -L 0.0.0.0:5432:${REMOTE_HOST}:${REMOTE_PORT} \
  ${TUNNEL_SSH_USER}@${TUNNEL_SSH_HOST}"
