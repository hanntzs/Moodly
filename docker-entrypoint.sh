#!/bin/sh
set -e

STORAGE_DIR="${LARAVEL_STORAGE_PATH:-/tmp/storage}"
mkdir -p \
  "$STORAGE_DIR/framework/views" \
  "$STORAGE_DIR/framework/cache/data" \
  "$STORAGE_DIR/framework/sessions" \
  "$STORAGE_DIR/logs" \
  "$STORAGE_DIR/fonts" \
  "$STORAGE_DIR/app/private" \
  "$STORAGE_DIR/app/public"
chown -R www-data:www-data "$STORAGE_DIR"

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
  DB_FILE="${DB_DATABASE:-/tmp/database.sqlite}"
  DB_DIR="$(dirname "$DB_FILE")"
  mkdir -p "$DB_DIR"
  if [ ! -f "$DB_FILE" ] && [ -f /var/www/html/database/seed.sqlite ]; then
    cp /var/www/html/database/seed.sqlite "$DB_FILE"
  fi
  chown www-data:www-data "$DB_FILE" 2>/dev/null || true
fi

exec apache2-foreground
