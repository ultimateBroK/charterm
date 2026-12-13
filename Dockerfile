# Personal (non-commercial) product image — Charterm / brand presets
# Build:  docker build -t charterm:local .
# Run:    docker run --rm -p 3000:3000 --env-file .env.local charterm:local
#
# Pure-Rust production runtime: charterm_server serves both the 47 /api/*
# endpoints and the pre-built static React SPA (dist/client) with zero Bun,
# zero node_modules, and zero Python runtime dependencies.
# Requires DEEPSEEK_API_KEY at runtime (never bake secrets into the image).

FROM oven/bun:1 AS ui-builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_BRAND_ID=charterm
ARG NEXT_PUBLIC_DEEPSEEK_MODEL=deepseek-flash
ENV NEXT_PUBLIC_BRAND_ID=$NEXT_PUBLIC_BRAND_ID
ENV NEXT_PUBLIC_DEEPSEEK_MODEL=$NEXT_PUBLIC_DEEPSEEK_MODEL
RUN bun run build

FROM rust:1-slim-bookworm AS rust-builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    libcurl4-openssl-dev \
  && rm -rf /var/lib/apt/lists/*
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release --workspace --locked

FROM debian:bookworm-slim AS runner
WORKDIR /app
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV PATH="/app/target/release:${PATH}"

# Product defaults — override with -e at runtime
ENV DEEPSEEK_MODEL=deepseek-flash
ENV DEEPSEEK_REASONING_EFFORT=max

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    libcurl4 \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 charterm \
  && useradd --system --uid 1001 --gid charterm charterm

COPY --from=ui-builder /app/dist/client ./dist/client
COPY --from=ui-builder /app/public ./public
COPY --from=ui-builder /app/drizzle ./drizzle
COPY --from=rust-builder /app/target/release/charterm_server ./charterm_server
COPY --from=rust-builder /app/target/release/charterm_server ./target/release/charterm_server
COPY --from=rust-builder /app/target/release/libcharterm_core.so ./target/release/libcharterm_core.so
COPY --from=rust-builder /app/target/release/charterm_ws_bridge ./target/release/charterm_ws_bridge
COPY --from=rust-builder /app/target/release/charterm_news ./target/release/charterm_news
COPY --from=rust-builder /app/target/release/charterm_tts ./target/release/charterm_tts
COPY --from=rust-builder /app/target/release/charterm_julia ./target/release/charterm_julia

# Runtime dirs for SQLite + OHLC cache
RUN mkdir -p data .cache/forex \
  && chown -R charterm:charterm /app

USER charterm
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT:-3000}/healthz || exit 1

LABEL org.opencontainers.image.title="Charterm" \
      org.opencontainers.image.description="Personal forex terminal Charterm — pure-Rust server & static SPA" \
      org.opencontainers.image.licenses="UNLICENSED-PERSONAL"

CMD ["./charterm_server"]
