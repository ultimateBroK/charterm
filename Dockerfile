# Personal (non-commercial) product image — Chat Lab / brand presets
# Build:  docker build -t chat-lab:local .
# Run:    docker run --rm -p 3000:3000 --env-file .env.local chat-lab:local
#
# Requires DEEPSEEK_API_KEY at runtime (never bake secrets into the image).

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

FROM node:22-bookworm-slim AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Brand + model are public build-time knobs (no secrets)
ARG NEXT_PUBLIC_BRAND_ID=chat-lab
ARG NEXT_PUBLIC_DEEPSEEK_MODEL=deepseek-v4-flash
ENV NEXT_PUBLIC_BRAND_ID=$NEXT_PUBLIC_BRAND_ID
ENV NEXT_PUBLIC_DEEPSEEK_MODEL=$NEXT_PUBLIC_DEEPSEEK_MODEL
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Product defaults — override with -e at runtime
ENV DEEPSEEK_MODEL=deepseek-v4-flash
ENV DEEPSEEK_REASONING_EFFORT=max
# Thinking default is ON in app code unless DEEPSEEK_THINKING=disabled

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/.npmrc ./.npmrc
COPY --from=builder /app/next.config.js ./next.config.js
# drizzle-kit migrations are applied at startup by lib/db/migrate.ts
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next

# Runtime dirs for SQLite + OHLC cache
RUN mkdir -p data .cache/forex \\
  && chown -R nextjs:nodejs data .cache

USER nextjs
EXPOSE 3000

LABEL org.opencontainers.image.title="Chat Lab" \
      org.opencontainers.image.description="Personal forex chat lab — DeepSeek V4 Flash reasoning max" \
      org.opencontainers.image.licenses="UNLICENSED-PERSONAL"

CMD ["node_modules/.bin/next", "start"]
