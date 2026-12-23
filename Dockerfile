# Uma imagem por serviço. No CI, por alvo; no Easypanel (sem campo de alvo), por arquivo:
#   Dockerfile (web, o último estágio), Dockerfile.api, Dockerfile.worker e Dockerfile.rooms (conferidos por teste).
#   docker build --target api    -t nd-api .
#   docker build --target worker -t nd-worker .
#   docker build --target rooms  -t nd-rooms .
#   docker build --target web    -t nd-web .
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/rooms/package.json apps/rooms/
COPY apps/web/package.json apps/web/
COPY scripts/sim/package.json scripts/sim/
RUN pnpm install --frozen-lockfile
COPY packages packages
COPY apps apps
ARG APP_VERSION=2.0.0
ENV APP_VERSION=$APP_VERSION
RUN pnpm -r build
RUN pnpm deploy --legacy --filter @nd/api --prod /out/api \
 && pnpm deploy --legacy --filter @nd/worker --prod /out/worker \
 && pnpm deploy --legacy --filter @nd/rooms --prod /out/rooms

FROM node:22-alpine AS api
ARG APP_VERSION=2.0.0
ENV NODE_ENV=production APP_VERSION=$APP_VERSION
WORKDIR /app
COPY --from=build /out/api ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/server.js"]

FROM node:22-alpine AS worker
ENV NODE_ENV=production
RUN apk add --no-cache postgresql17-client
WORKDIR /app
COPY --from=build /out/worker ./
USER node
CMD ["node", "dist/main.js"]

FROM node:22-alpine AS rooms
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/rooms ./
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3100/health || exit 1
CMD ["node", "dist/main.js"]

FROM nginx:1.27-alpine AS web
# API_UPSTREAM: endereço interno do serviço da API no Easypanel (ex.: http://gbptsaln_ilc-api:3000)
ENV API_UPSTREAM=http://api:3000
# ROOMS_UPSTREAM: endereço interno do serviço de salas (ex.: http://gbptsaln_ilc-salas:3100)
ENV ROOMS_UPSTREAM=http://rooms:3100
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
