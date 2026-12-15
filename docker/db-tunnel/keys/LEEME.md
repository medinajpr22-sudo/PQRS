# Llaves del túnel a PostgreSQL

Aquí van (nunca se suben a git ni entran a la imagen):

- `id_ed25519`: llave privada del túnel (`ssh-keygen -t ed25519 -N "" -C pqrs-tunel -f id_ed25519`).
- `known_hosts`: huella del servidor de la base (`ssh-keyscan -t ed25519 IP-DEL-SERVIDOR > known_hosts`; compárala con la del servidor).

Permisos: `chmod 600 id_ed25519`. Ver deploy/PRODUCCION.md.
