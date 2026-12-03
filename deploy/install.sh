#!/usr/bin/env bash
# Установка сервера «Спецификатор» на чистый Ubuntu 24.04 или новее. Запуск от root:
#   bash deploy/install.sh
# Сервер закрыт для интернета: открыт только SSH, сайт и админка доступны только устройствам вашей сети Tailscale
# (Mac, планшеты — через Wi-Fi и мобильный интернет одинаково).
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
if ! command -v tailscale >/dev/null; then
  echo "Ставлю Tailscale…"
  curl -fsSL https://tailscale.com/install.sh | sh
fi

# Брандмауэр: снаружи только SSH. Tailscale ходит своим шифрованным каналом.
if command -v ufw >/dev/null; then
  ufw allow 22/tcp >/dev/null; ufw delete allow 80/tcp >/dev/null 2>&1 || true; ufw delete allow 443/tcp >/dev/null 2>&1 || true
  ufw --force enable >/dev/null
fi

if ! tailscale status >/dev/null 2>&1; then
  echo
  echo "Сейчас появится ссылка. Откройте её на Mac и войдите в Tailscale (тот же вход потом — на планшетах)."
  tailscale up --hostname=specifikator
fi

if [ ! -f .env ]; then
  echo
  echo "Адрес OData 1С, вида https://<сервер>/<база>/odata/standard.odata"
  read -rp "Адрес (пусто — работать на заглушке 1С): " ONEC_ODATA_URL
  ONEC_LOGIN=""; ONEC_PASSWORD=""; ONEC_WRITE=0
  if [ -n "$ONEC_ODATA_URL" ]; then
    read -rp "Логин 1С: " ONEC_LOGIN
    read -rsp "Пароль 1С (не виден): " ONEC_PASSWORD; echo
    echo "Записывать спецификации в 1С? Пока проверяете планшеты — «нет»: справочники берутся из 1С, а в 1С ничего не пишется."
    read -rp "Записывать в 1С (да/нет) [нет]: " W; [ "$W" = "да" ] && ONEC_WRITE=1
  fi
  TABLET_TOKEN=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')
  umask 077
  cat > .env <<ENV
ONEC_ODATA_URL=${ONEC_ODATA_URL}
ONEC_LOGIN=${ONEC_LOGIN}
ONEC_PASSWORD=${ONEC_PASSWORD}
ONEC_WRITE=${ONEC_WRITE}
TABLET_TOKEN=${TABLET_TOKEN}
ENV
  chmod 600 .env
fi
set -a; . ./.env; set +a
mkdir -p data

echo "Собираю и запускаю…"
docker compose up -d --build app

# HTTPS-адрес внутри сети Tailscale: https://specifikator.<сеть>.ts.net
tailscale serve --bg 8080
NAME=$(tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')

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
echo "Готово. Сайт открывается только на устройствах с включённым Tailscale."
echo "  Админка:        https://${NAME}/admin/"
echo "  Адрес для планшетов (VITE_API_URL): https://${NAME}"
echo "  Токен планшетов (VITE_TABLET_TOKEN): ${TABLET_TOKEN}"
echo "  Проверка:       https://${NAME}/api/health"
echo "Добавить проверяющего: cd $(pwd) && docker compose exec -it app npx tsx admin-cli.ts \"Имя Фамилия\""
