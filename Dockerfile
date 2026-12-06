# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/server apps/server
COPY apps/web apps/web

ARG VITE_STRIPE_BILLBOARD_LINK=""
ENV VITE_STRIPE_BILLBOARD_LINK=${VITE_STRIPE_BILLBOARD_LINK}

RUN pnpm --filter @snowglobe/shared build \
 && pnpm --filter @snowglobe/server build \
 && pnpm --filter @snowglobe/web build

RUN pnpm deploy --filter @snowglobe/server --prod /prod/server

# --- Hardened Backend Runtime ---
FROM node:22-alpine AS server
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S snowglobe && adduser -S snowglobe -G snowglobe
COPY --from=builder --chown=snowglobe:snowglobe /prod/server ./
COPY --from=builder --chown=snowglobe:snowglobe /app/apps/server/dist ./dist
COPY --from=builder --chown=snowglobe:snowglobe /app/apps/server/data ./data

USER snowglobe
EXPOSE 3001

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1

CMD ["node", "dist/index.js"]

# --- Hardened Caddy Frontend + Reverse Proxy Runtime ---
FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=builder /app/apps/web/dist /srv
EXPOSE 80 443
