# Snackpot – web (/) + aplikácia (/app/) + API (/api/) v jednom kontajneri pre Google Cloud Run.
# Build context: priečinok snackpot/  (gcloud run deploy --source snackpot)

FROM node:22-slim AS build
WORKDIR /src/app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY app/ ./
ARG APP_VERSION=dev
RUN npm run lint && NODE_ENV=test npm test && npm run build && npm prune --omit=dev

FROM node:22-slim
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    APP_ROOT=/srv/app \
    WEB_DIR=/srv/web \
    DATA_FILE=/data/db.json \
    PORT=8080
WORKDIR /srv/app
COPY --from=build /src/app/package.json ./
COPY --from=build /src/app/node_modules ./node_modules
COPY --from=build /src/app/build ./build
COPY --from=build /src/app/dist ./dist
COPY web/ /srv/web/
EXPOSE 8080
CMD ["node", "build/server.cjs"]
