#!/usr/bin/env bash
# Сборка APK для планшетов на Mac. Адрес и токен берёт с сервера сам — токен не печатается и в чат не попадает.
#   bash tools/build-apk.sh              — собрать с текущим токеном
#   bash tools/build-apk.sh --new-token  — сначала сменить токен на сервере (старые APK перестанут отправлять)
# Готовый файл: ~/Desktop/Specifikator.apk
set -euo pipefail
cd "$(dirname "$0")/.."
SERVER=root@5.222.59.188
URL=https://specifikator.tail2cb88e.ts.net

if [ "${1:-}" = "--new-token" ]; then
  echo "Меняю токен планшетов на сервере…"
  ssh "$SERVER" 'cd /opt/specifikator/deploy && T=$(head -c 24 /dev/urandom | base64 | tr -d "/+=") && sed -i "s/^TABLET_TOKEN=.*/TABLET_TOKEN=$T/" .env && docker compose up -d app >/dev/null 2>&1'
fi
TOKEN=$(ssh "$SERVER" "grep '^TABLET_TOKEN=' /opt/specifikator/deploy/.env | cut -d= -f2-")
[ -n "$TOKEN" ] || { echo "Не получил токен с сервера"; exit 1; }
umask 077
printf 'VITE_API_URL=%s\nVITE_TABLET_TOKEN=%s\n' "$URL" "$TOKEN" > .env.local

# Java для Gradle — встроенная в Android Studio.
if [ -z "${JAVA_HOME:-}" ] && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
fi

echo "Собираю приложение…"
npm run cap:sync >/dev/null
(cd android && ./gradlew -q assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk ~/Desktop/Specifikator.apk
echo "Готово: ~/Desktop/Specifikator.apk (сервер $URL)"
