# syntax=docker/dockerfile:1.7
# ==========================================================================
#  Portal PQRS — imagen de producción
#    docker build -t app-pqrs:latest .
#  Una sola imagen sirve para la web y para el worker de colas
#  (variable CONTAINER_ROLE=web | worker | scheduler).
# ==========================================================================

# La misma versión con la que se desarrolla (PHP 8.5).
ARG PHP_VERSION=8.5

# --------------------------------------------------------------------------
# Base: PHP-FPM + extensiones que necesita la app
# --------------------------------------------------------------------------
FROM php:${PHP_VERSION}-fpm-bookworm AS base

COPY --from=mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/
# OPcache viene incluido desde PHP 8.5; antes hay que instalarlo.
RUN install-php-extensions pdo_pgsql pgsql intl zip bcmath gd pcntl \
      $(php -r 'echo PHP_VERSION_ID < 80500 ? "opcache" : "";') \
 && apt-get update \
 && apt-get install -y --no-install-recommends unzip git curl \
 && rm -rf /var/lib/apt/lists/*

ENV TZ=America/Bogota
WORKDIR /var/www/html

# --------------------------------------------------------------------------
# Build: dependencias PHP + compilación de assets (Vite necesita PHP porque
# Wayfinder ejecuta «php artisan wayfinder:generate» durante el build)
# --------------------------------------------------------------------------
FROM base AS build
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Valores solo para compilar (no se conecta a ninguna base de datos).
ENV APP_ENV=production APP_DEBUG=false APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
    DB_CONNECTION=pgsql CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync \
    COMPOSER_ALLOW_SUPERUSER=1

# 1) Dependencias (capas cacheables)
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --no-scripts --no-autoloader

COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

# 2) Código y build
COPY . .
RUN composer dump-autoload --optimize --no-dev \
 && php artisan package:discover --ansi \
 && npm run build \
 && test -f public/build/manifest.json \
 && rm -rf node_modules resources/js/actions resources/js/routes resources/js/wayfinder \
           bootstrap/cache/config.php bootstrap/cache/routes-*.php

# --------------------------------------------------------------------------
# Runtime: nginx + PHP-FPM + supervisor
# --------------------------------------------------------------------------
FROM base AS runtime

RUN apt-get update \
 && apt-get install -y --no-install-recommends nginx supervisor postgresql-client \
 && rm -rf /var/lib/apt/lists/* /etc/nginx/sites-enabled/default \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY docker/php.ini            $PHP_INI_DIR/conf.d/99-pqrs.ini
COPY docker/php-fpm.conf       /usr/local/etc/php-fpm.d/zz-pqrs.conf
COPY docker/nginx.conf         /etc/nginx/conf.d/pqrs.conf
COPY docker/supervisord.conf   /etc/supervisor/conf.d/pqrs.conf
COPY docker/entrypoint.sh      /usr/local/bin/entrypoint
RUN chmod +x /usr/local/bin/entrypoint

COPY --from=build --chown=www-data:www-data /var/www/html /var/www/html

RUN mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views \
             storage/logs storage/app/public bootstrap/cache \
 && chown -R www-data:www-data storage bootstrap/cache

ENV CONTAINER_ROLE=web \
    RUN_MIGRATIONS=true \
    LOG_CHANNEL=stderr

EXPOSE 8080
VOLUME ["/var/www/html/storage"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD [ "$CONTAINER_ROLE" != "web" ] || curl -fsS http://127.0.0.1:8080/up >/dev/null || exit 1

ENTRYPOINT ["entrypoint"]
