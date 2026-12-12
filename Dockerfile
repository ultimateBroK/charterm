# Personal (non-commercial) product image — Charterm / brand presets
# Build:  docker build -t charterm:local .
# Run:    docker run --rm -p 3000:3000 --env-file .env.local charterm:local
#
# Requires DEEPSEEK_API_KEY at runtime (never bake secrets into the image).

FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1 AS prod-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1 AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Brand + model are public build-time knobs (no secrets)
ARG NEXT_PUBLIC_BRAND_ID=charterm
ARG NEXT_PUBLIC_DEEPSEEK_MODEL=deepseek-flash
ENV NEXT_PUBLIC_BRAND_ID=$NEXT_PUBLIC_BRAND_ID
ENV NEXT_PUBLIC_DEEPSEEK_MODEL=$NEXT_PUBLIC_DEEPSEEK_MODEL
RUN bun run build

FROM rust:1-slim-bookworm AS rust-builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release --workspace --locked

FROM oven/bun:1 AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Product defaults — override with -e at runtime
ENV DEEPSEEK_MODEL=deepseek-flash
ENV DEEPSEEK_REASONING_EFFORT=max

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs bunuser

COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/bun.lock ./bun.lock
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/instrumentation.ts ./instrumentation.ts
COPY --from=builder /app/scripts/prod-server.ts ./scripts/prod-server.ts
COPY --from=builder /app/lib ./lib
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=rust-builder /app/target/release/libcharterm_core.so ./target/release/libcharterm_core.so
COPY --from=rust-builder /app/target/release/charterm_ws_bridge ./target/release/charterm_ws_bridge
COPY --from=rust-builder /app/target/release/charterm_news ./target/release/charterm_news
COPY --from=rust-builder /app/target/release/charterm_tts ./target/release/charterm_tts
COPY --from=rust-builder /app/target/release/charterm_julia ./target/release/charterm_julia

# Runtime dirs for SQLite + OHLC cache
RUN mkdir -p data .cache/forex \
  && chown -R bunuser:nodejs data .cache

USER bunuser
EXPOSE 3000

LABEL org.opencontainers.image.title="Charterm" \
      org.opencontainers.image.description="Personal forex terminal Charterm — DeepSeek Flash reasoning max" \
      org.opencontainers.image.licenses="UNLICENSED-PERSONAL"

CMD ["bun", "run", "start"]
