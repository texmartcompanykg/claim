# Спецификатор — приложение для планшета

Приложение для спецификаторов склада Red Express: приёмка груза, места с RFID-метками, доп. услуги, проверка маркировки, акт с подписью клиента.

Один код даёт два варианта:

- **веб-версия** — открывается в браузере, удобно смотреть изменения;
- **APK для Android** — ставится на планшеты напрямую, без Google Play.

Сейчас это каркас на тестовых данных: экраны работают, но 1С и RFID-ридер ещё не подключены.

## Что внутри

- `src/screens/` — экраны: `Requisites` (реквизиты), `Places` (места и метки), `Check` (услуги, маркировка, фото), `Compare` (сверка с Честным знаком), `Sign` (акт для подписи клиента).
- `src/data.ts` — тестовые данные и справочники. Позже их заменят ответы 1С.
- `src/styles.css` — стиль Red Express.
- `android/` — Android-проект, его создаёт Capacitor. Руками в нём почти ничего не меняем.

## Веб-админка «Проверка приёмок»

Для заведующих складами и руководителей спецификаторов. Открывается в браузере по адресу веб-версии с `#admin` в конце, например `http://localhost:5173/#admin`. Пока работает на тестовой очереди.

Правила сверки — `src/rules.ts`, проверки правил — `npx tsx src/rules.test.ts`.

## Первая настройка Mac (один раз)

1. Установите **Node.js 22**: https://nodejs.org или `brew install node@22`.
2. Установите **Android Studio**: https://developer.android.com/studio. При первом запуске согласитесь на установку Android SDK.
3. В Android Studio откройте *Settings → Languages & Frameworks → Android SDK* и проверьте, что стоят **Android SDK Platform 36** и **Android SDK Build-Tools**.
4. Добавьте в `~/.zshrc` и перезапустите терминал:

   ```sh
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```

   Java отдельно ставить не нужно: она есть внутри Android Studio.
5. Скачайте репозиторий и поставьте зависимости:

   ```sh
   git clone https://github.com/texmartcompanykg/claim.git
   cd claim/app
   npm install
   ```

## Посмотреть в браузере

```sh
npm run dev
```

Откройте адрес из терминала. Изменения в коде видны сразу, без пересборки. С планшета в той же сети откройте адрес с IP Mac (его тоже покажет терминал).

## Собрать APK

```sh
cd claim/app
git pull
npm install          # только если изменился package.json
npm run cap:sync     # собирает веб-часть и копирует её в android/
cd android
./gradlew assembleDebug
```

Готовый файл: `android/app/build/outputs/apk/debug/app-debug.apk`. Сборка занимает 2–3 минуты, первая — дольше: Gradle скачивает свои файлы.

Можно и через Android Studio: `npm run cap:open`, затем *Build → Build App Bundle(s) / APK(s) → Build APK(s)*.

## Поставить на планшет

**По кабелю:**

1. На планшете включите режим разработчика: *Настройки → О планшете*, 7 раз нажмите «Номер сборки».
2. В *Настройки → Для разработчиков* включите «Отладка по USB».
3. Подключите кабель и выполните:

   ```sh
   adb install -r android/app/build/outputs/apk/debug/app-debug.apk
   ```

   `-r` обновляет приложение и сохраняет его данные.

**Без кабеля:** отправьте `app-debug.apk` в Telegram или WhatsApp, откройте файл на планшете и разрешите установку из этого источника.

## Как идут изменения

1. Я отправляю правки в ветку.
2. Вы на Mac делаете `git pull` и шаги из «Собрать APK».
3. Ставите новый APK поверх старого. Черновики на планшете сохраняются.

## Дальше

- **RFID-ридер ELFDAY LT-CA100** — подключение по Bluetooth через нативный плагин. Нужно узнать, какой вариант у ридера: классический Bluetooth (SPP) или BLE. Заметка для разработчика: `/mnt/project-files/specifikator/rfid-ridery-lt-ca100.md` в проекте.
- **1С** — отправка спецификации и справочники (клиенты, города, прайс).
- **Подписанный APK** для рабочих планшетов: debug-сборка подходит для проверки, для работы сделаем release с ключом.
