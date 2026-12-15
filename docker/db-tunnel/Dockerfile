# Túnel SSH hacia el servidor de PostgreSQL (ver docker-compose.tunel.yml).
FROM alpine:3.21
RUN apk add --no-cache openssh-client autossh \
 && adduser -D -H -s /sbin/nologin tunel
COPY entrypoint.sh /usr/local/bin/tunel
RUN chmod 755 /usr/local/bin/tunel
ENTRYPOINT ["/usr/local/bin/tunel"]
