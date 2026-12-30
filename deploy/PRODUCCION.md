# Portal PQRSF en producción (servidor propio con Docker)

Guía paso a paso para un servidor Linux (Ubuntu 24.04 o Debian 12). Los
comandos con `sudo` van en el servidor.

Cómo queda montado:

```
Internet ──443──► nginx del servidor (HTTPS) ──► 127.0.0.1:8080 web ─┐
                                                                     ├─ red interna ─► PostgreSQL
                                                 worker (correos) ───┘   (sin puertos, sin internet)
```

- Del servidor solo se abren los puertos **22** (SSH), **80** y **443**.
- La app escucha solo en `127.0.0.1`: nadie le llega sin pasar por el HTTPS.
- PostgreSQL no publica ningún puerto. Para administrarlo desde tu PC se
  usa un **túnel SSH** (sección 8). Si la base está en otro servidor, la
  app también llega a ella por un túnel SSH (sección 9).
- La app entra a PostgreSQL con un usuario **sin superusuario**: solo puede
  crear las bases de las empresas.

## Antes de empezar

| Se necesita | Quién lo entrega |
|---|---|
| Servidor Ubuntu 24.04 o Debian 12, con 2 CPU, 4 GB de RAM y 40 GB de disco como punto de partida | Infraestructura |
| Dominio con dos registros DNS: `pqrs.tudominio.com` y `*.pqrs.tudominio.com` | Quien administra el DNS |
| Certificado que cubra los dos (paso 3) | Infraestructura |
| Buzón y app de Microsoft 365 ([guía](../docs/correo-microsoft-365.md)) | Administrador de Microsoft 365 |
| Salida a internet por el puerto 443 hacia `login.microsoftonline.com` y `graph.microsoft.com` | Redes |
| Acceso al repositorio y la fuente Circe Rounded (no está en Git) | Desarrollo |

Para revisar la aplicación antes de publicarla: [documentación técnica](../docs/DOCUMENTACION-TECNICA.md).
Los datos de prueba del computador de desarrollo **no se copian**: el servidor arranca con una base vacía.

---

## 1. Preparar el servidor

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y ca-certificates curl git ufw fail2ban unattended-upgrades nginx
sudo dpkg-reconfigure -plow unattended-upgrades      # parches de seguridad solos

# Docker oficial
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # cierra la sesión SSH y vuelve a entrar
docker compose version             # debe ser 2.24 o más nuevo
```

### SSH solo con llave

Desde tu PC: `ssh-copy-id tu-usuario@tu-servidor`. Prueba que entras sin
contraseña y, **con otra sesión abierta por si acaso**:

```bash
sudo tee /etc/ssh/sshd_config.d/10-pqrs.conf >/dev/null <<'CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
MaxAuthTries 3
AllowTcpForwarding local
X11Forwarding no
CONF
sudo sshd -t && sudo systemctl reload ssh
```

`AllowTcpForwarding local` deja usar túneles `ssh -L` (sección 8) y nada más.

### Cortafuegos

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

> Docker se salta UFW con los puertos que publica. Por eso el compose
> publica la web solo en `127.0.0.1` y la base en ninguno. No cambies
> `PQRS_BIND` a `0.0.0.0` en producción.

## 2. Código y secretos

```bash
sudo mkdir -p /opt/app-pqrs && sudo chown $USER: /opt/app-pqrs
git clone <tu-repositorio> /opt/app-pqrs        # o copia la carpeta por scp/rsync
cd /opt/app-pqrs
# La fuente Circe Rounded (licencia comercial) no está en git: cópiala a resources/fonts/

cp docker/env.docker.example .env.docker
chmod 600 .env.docker
```

Llena `.env.docker`:

| Variable | Valor |
|---|---|
| `APP_URL` | `https://pqrs.tudominio.com` |
| `CENTRAL_DOMAINS` | `pqrs.tudominio.com` |
| `APP_KEY` | `docker compose run --rm --no-deps web php artisan key:generate --show` (después del build del paso 4) |
| `PASSKEYS_USER_HANDLE_SECRET` | `openssl rand -base64 32` (no se cambia nunca más) |
| `DB_PASSWORD` | `openssl rand -base64 32` |
| `POSTGRES_PASSWORD` | otra: `openssl rand -base64 32` |
| `SESSION_SECURE_COOKIE` | `true` |
| `MICROSOFT_GRAPH_*` | los de la app de Entra ID para el correo |

`DB_USERNAME` (app) y `POSTGRES_USER` (dueño) deben ser **distintos**: así
lo trae el ejemplo (`pqrs_app` / `pqrs_admin`).

## 3. HTTPS (certificado para el dominio y sus subdominios)

DNS: dos registros A al IP del servidor: `pqrs.tudominio.com` y
`*.pqrs.tudominio.com`.

El certificado comodín (`*.`) de Let's Encrypt se valida por DNS. Con
Cloudflare como DNS:

```bash
sudo apt install -y certbot python3-certbot-dns-cloudflare
sudo install -m 600 /dev/null /root/cloudflare.ini
sudo nano /root/cloudflare.ini     # dns_cloudflare_api_token = <token con permiso Zone:DNS:Edit>
sudo certbot certonly --dns-cloudflare --dns-cloudflare-credentials /root/cloudflare.ini \
  -d pqrs.tudominio.com -d '*.pqrs.tudominio.com'
```

(Con otro proveedor de DNS hay un plugin parecido; si no, `--manual
--preferred-challenges dns`, que hay que renovar a mano cada 90 días.)

Luego el nginx del servidor:

```bash
sudo cp deploy/nginx-host.conf /etc/nginx/sites-available/pqrs
sudo sed -i 's/pqrs.tudominio.com/TU-DOMINIO-REAL/g' /etc/nginx/sites-available/pqrs
sudo ln -s /etc/nginx/sites-available/pqrs /etc/nginx/sites-enabled/pqrs
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## 4. Arrancar

```bash
cd /opt/app-pqrs
docker compose build
# pega el APP_KEY en .env.docker (ver tabla)
docker compose up -d
docker compose logs -f web        # espera «Migraciones…» y que quede healthy
```

## 5. Super administrador

No hay ningún usuario por defecto. Crea el tuyo (la contraseña no se ve
mientras la escribes y no queda guardada en ningún archivo):

```bash
docker compose exec web php artisan pqrs:super-admin
```

En producción la contraseña debe tener 12 o más caracteres con mayúsculas,
minúsculas, números y símbolos, y no estar en filtraciones conocidas.

Si en una base vieja quedó el usuario de prueba del seeder anterior:

```bash
docker compose exec web php artisan pqrs:super-admin --quitar=admin@pqrs.test
```

(No deja quitar al último super administrador.) Después de entrar, activa
la verificación en dos pasos o una passkey desde *Configuración → Seguridad*.

## 6. Comprobar

- `https://pqrs.tudominio.com` abre el login; `http://` redirige a `https://`.
- Crea una empresa con dominio `empresa.pqrs.tudominio.com` y ábrela.
- Desde tu PC, la base NO debe responder: `nc -zv tu-servidor 5432` → falla.
- La app tampoco directa: `nc -zv tu-servidor 8080` → falla.

### Configurar la empresa

1. En el panel central, crea la empresa y anota su id (también sale con `docker compose exec web php artisan tenants:list`).
2. Carga las sedes, los plazos, los catálogos y la encuesta de Salud Renal:

   ```bash
   docker compose exec -u www-data web php artisan pqrs:configurar-salud ID-EMPRESA
   ```

   Para actualizar después **solo las sedes**, sin tocar lo demás:

   ```bash
   docker compose exec -u www-data web php artisan pqrs:configurar-salud ID-EMPRESA --solo-sedes --quitar-otras
   ```

3. Sube el logo y crea los usuarios con sus sedes.

### Probar los correos

```bash
docker compose exec worker php artisan pqrs:probar-correo tu@correo.com --empresa=ID-EMPRESA
```

El correo debe llegar con el logo de la empresa. Luego radica una solicitud en el portal con tu correo y respóndela desde el panel: deben llegarte el radicado y la respuesta.

Si no llega:

| Revisa | Cómo |
|---|---|
| Que el worker esté corriendo | `docker compose ps worker` |
| El error, si lo hubo | `docker compose logs worker --tail 100` |
| Correos que ya no se reintentan | `docker compose exec web php artisan queue:failed` |
| Reenviarlos después de corregir | `docker compose exec web php artisan queue:retry all` |
| Que la solicitud tenga correo del peticionario | Detalle de la solicitud. Sin correo no se envía nada |
| Correo no deseado y tope de 3 acuses diarios por dirección en el portal | Documentación técnica, sección 5 |

El secreto de Microsoft **vence**: anota la fecha y renuévalo antes, o dejarán de salir todos los correos.

## 7. Respaldos

```bash
chmod +x deploy/backup.sh
./deploy/backup.sh                 # prueba
sudo crontab -e                    # agrega:
15 2 * * * cd /opt/app-pqrs && ./deploy/backup.sh >> /var/log/pqrs-backup.log 2>&1
```

Guarda **14 días** en `/opt/app-pqrs/backups`, con permisos solo para el
dueño. Tienen datos de pacientes: cópialos también fuera del servidor
(otro disco o Azure Blob con acceso privado). Prueba restaurar uno de vez en
cuando:

```bash
docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" pqrs_prueba && pg_restore -U "$POSTGRES_USER" -d pqrs_prueba --no-owner' < backups/AAAA-MM-DD/pqrs.dump
docker compose exec db dropdb -U pqrs_admin pqrs_prueba      # al terminar la prueba
```

## 8. Entrar a la base desde tu PC (túnel SSH)

La base no tiene puerto abierto. Cuando necesites DBeaver/pgAdmin:

```bash
# En el servidor: publica la base SOLO en 127.0.0.1:5433 del servidor
docker compose -f docker-compose.yml -f docker-compose.dbadmin.yml up -d db

# En tu PC: abre el túnel (déjalo abierto mientras trabajas)
ssh -N -L 5433:127.0.0.1:5433 tu-usuario@tu-servidor
```

En DBeaver: host `localhost`, puerto `5433`, base `pqrs`, usuario
`pqrs_app`. Al terminar, cierra el túnel (Ctrl+C) y en el servidor:

```bash
docker compose up -d db            # vuelve a quedar sin puerto
```

Para una consulta rápida no hace falta túnel:
`docker compose exec db psql -U pqrs_app -d pqrs`.

## 9. Base de datos en OTRO servidor (túnel SSH permanente)

La app llega a PostgreSQL por SSH cifrado; la base sigue sin puerto abierto
a internet.

**En el servidor de la base:**

```bash
# PostgreSQL escuchando solo en el propio servidor
#   postgresql.conf:  listen_addresses = 'localhost'
#   pg_hba.conf:      host  all  pqrs_app  127.0.0.1/32  scram-sha-256
# Usuario de la app sin superusuario:
sudo -u postgres psql -c "CREATE ROLE pqrs_app LOGIN CREATEDB PASSWORD '<contraseña>';"
sudo -u postgres psql -c "CREATE DATABASE pqrs OWNER pqrs_app;"

# Usuario de sistema que SOLO sirve para el túnel (sin shell)
sudo adduser --system --group --shell /usr/sbin/nologin pqrs-tunel
sudo install -d -m 700 -o pqrs-tunel -g pqrs-tunel /home/pqrs-tunel/.ssh
```

**En el servidor de la app:**

```bash
cd /opt/app-pqrs/docker/db-tunnel/keys
ssh-keygen -t ed25519 -N "" -C pqrs-tunel -f id_ed25519
chmod 600 id_ed25519
ssh-keyscan -t ed25519 IP-DEL-SERVIDOR-DE-LA-BASE > known_hosts
# Compara la huella con la del otro servidor:
#   ssh-keygen -lf known_hosts   vs   (allá) ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
cat id_ed25519.pub                 # cópiala
```

**De vuelta en el servidor de la base**, autoriza la llave **solo** para
reenviar al puerto de PostgreSQL (no puede abrir una consola ni ir a otro
lado):

```bash
echo 'restrict,port-forwarding,permitopen="127.0.0.1:5432" <pega aquí la llave .pub>' \
  | sudo tee /home/pqrs-tunel/.ssh/authorized_keys
sudo chown pqrs-tunel: /home/pqrs-tunel/.ssh/authorized_keys
sudo chmod 600 /home/pqrs-tunel/.ssh/authorized_keys
```

Si ese servidor tiene `AllowTcpForwarding no` en sshd, agrega al final de
`/etc/ssh/sshd_config`:

```
Match User pqrs-tunel
    AllowTcpForwarding local
    PermitOpen 127.0.0.1:5432
    X11Forwarding no
    PermitTTY no
```

**En `.env.docker` del servidor de la app:**

```
DB_HOST=db-tunnel
DB_PORT=5432
DB_USERNAME=pqrs_app
TUNNEL_SSH_HOST=IP-DEL-SERVIDOR-DE-LA-BASE
TUNNEL_SSH_PORT=22
TUNNEL_SSH_USER=pqrs-tunel
```

Y en `/opt/app-pqrs/.env` (archivo que lee docker compose, no la app):

```
COMPOSE_FILE=docker-compose.yml:docker-compose.tunel.yml
```

```bash
docker compose up -d --build
docker compose logs db-tunnel      # «Túnel: pqrs-tunel@… → 127.0.0.1:5432»
```

Si se cae la conexión, el túnel se reconecta solo. Los respaldos de la base
se hacen en su propio servidor (`pg_dump`).

## 10. Actualizar a una versión nueva

```bash
cd /opt/app-pqrs
./deploy/backup.sh
git pull                           # o copia los archivos nuevos
docker compose up -d --build       # la web migra al arrancar
docker image prune -f
```

### Si la versión nueva falla

```bash
git log --oneline -5               # busca la versión anterior
git checkout VERSION-ANTERIOR
docker compose up -d --build
```

Esto devuelve el código, no la base. Si la versión nueva cambió tablas y la anterior no funciona con ellas, restaura también el respaldo que sacaste antes de actualizar.

## Lista de verificación de seguridad

- [ ] `APP_DEBUG=false`, `APP_ENV=production`, `SESSION_SECURE_COOKIE=true`
- [ ] `SESSION_DOMAIN` vacío o `null` (nunca `.tudominio.com`)
- [ ] `.env.docker` con permisos 600 y fuera de git
- [ ] `DB_USERNAME` ≠ `POSTGRES_USER` y contraseñas distintas
- [ ] Ningún super administrador de prueba (`admin@pqrs.test`)
- [ ] Super administradores con verificación en dos pasos o passkey
- [ ] Solo los puertos 22, 80 y 443 abiertos; SSH sin contraseña
- [ ] `nc -zv tu-servidor 5432` y `8080` fallan desde afuera
- [ ] Respaldos diarios copiados fuera del servidor y probados
- [ ] Correo de prueba recibido, con logo, y fecha de vencimiento del secreto anotada
- [ ] Certificado se renueva solo: `sudo certbot renew --dry-run`
