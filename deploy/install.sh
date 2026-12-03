#!/usr/bin/env bash
# Установка сервера «Спецификатор» на чистый Ubuntu 24.04 или новее. Запуск от root из папки репозитория:
#   bash deploy/install.sh
# Спросит адрес OData 1С, логин и пароль 1С (пароль не виден при вводе), имя и пароль первого проверяющего.
# Пароли остаются только на этом сервере, в deploy/.env (права 600) и deploy/data/admins.json (хеш).
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v docker >/dev/null; then
  echo "Ставлю Docker…"
  apt-get update -qq
  apt-get install -y -qq docker.io docker-compose-v2 >/dev/null || curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi
if command -v ufw >/dev/null; then ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null; fi

IP=$(curl -fsS https://api.ipify.org || hostname -I | awk '{print $1}')
DEFAULT_DOMAIN="${IP//./-}.sslip.io"

if [ ! -f .env ]; then
  echo
  read -rp "Домен сервера [${DEFAULT_DOMAIN}]: " DOMAIN; DOMAIN=${DOMAIN:-$DEFAULT_DOMAIN}
  echo "С каких адресов открывать сайт: внешние IP склада и офиса через пробел (узнать: зайти с их сети на 2ip.ru)."
  ALLOWED_IPS=""
  while [ -z "$ALLOWED_IPS" ]; do read -rp "IP через пробел: " ALLOWED_IPS; done
  echo "Адрес OData 1С, вида https://<сервер>/<база>/odata/standard.odata"
  read -rp "Адрес (пусто — работать на заглушке 1С): " ONEC_ODATA_URL
  ONEC_LOGIN=""; ONEC_PASSWORD=""
  if [ -n "$ONEC_ODATA_URL" ]; then
    read -rp "Логин 1С: " ONEC_LOGIN
    read -rsp "Пароль 1С (не виден): " ONEC_PASSWORD; echo
  fi
  TABLET_TOKEN=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')
  umask 077
  cat > .env <<ENV
DOMAIN=${DOMAIN}
ALLOWED_IPS=${ALLOWED_IPS}
ONEC_ODATA_URL=${ONEC_ODATA_URL}
ONEC_LOGIN=${ONEC_LOGIN}
ONEC_PASSWORD=${ONEC_PASSWORD}
TABLET_TOKEN=${TABLET_TOKEN}
ENV
  chmod 600 .env
fi
set -a; . ./.env; set +a
mkdir -p data

echo "Собираю и запускаю…"
docker compose up -d --build

if [ ! -s data/admins.json ]; then
  echo
  read -rp "Имя первого проверяющего (например, Жанара Келдибекова): " ADMIN
  docker compose exec -it app npx tsx admin-cli.ts "$ADMIN"
fi

# Ежедневная копия базы, хранится 14 дней.
cat > /etc/cron.daily/specifikator-backup <<CRON
#!/bin/sh
mkdir -p /var/backups/specifikator
cp $(pwd)/data/specifikator.db /var/backups/specifikator/specifikator-\$(date +%F).db
find /var/backups/specifikator -name '*.db' -mtime +14 -delete
CRON
chmod +x /etc/cron.daily/specifikator-backup

echo
echo "Готово."
echo "  Сайт открыт только с адресов: ${ALLOWED_IPS} (поменять — ALLOWED_IPS в deploy/.env, затем docker compose up -d)"
echo "  Админка:        https://${DOMAIN}/admin/"
echo "  Адрес для планшетов (VITE_API_URL): https://${DOMAIN}"
echo "  Токен планшетов (VITE_TABLET_TOKEN): ${TABLET_TOKEN}"
echo "  Проверка:       https://${DOMAIN}/api/health"
echo "Добавить проверяющего: cd $(pwd) && docker compose exec -it app npx tsx admin-cli.ts \"Имя Фамилия\""
