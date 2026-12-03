# Сервер приложения «Спецификатор» и админка. Сборка из корня репозитория: docker build -f deploy/Dockerfile .
FROM node:22-alpine AS web
WORKDIR /srv/app
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:22-alpine
WORKDIR /srv
COPY server/package.json server/
RUN cd server && npm install --omit=dev
COPY server/ server/
# app/package.json нужен ради "type": "module", иначе общий код app/src не загрузится.
COPY app/package.json app/
COPY app/src/ app/src/
COPY --from=web /srv/app/dist app/dist
ENV NODE_ENV=production DATA_DIR=/data PORT=8080 NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8080
WORKDIR /srv/server
CMD ["npx", "tsx", "index.ts"]
