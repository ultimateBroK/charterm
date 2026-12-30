# Personal (non-commercial) product image — Charterm / brand presets
# Build:  docker build -t charterm:local .
# Run:    docker run --rm -p 3000:3000 --env-file .env.local charterm:local
#
# Pure-Rust production runtime: charterm_server serves the /api/*
# endpoints and the pre-built static React SPA (dist/client) with zero Bun,
# zero node_modules, and zero Python runtime dependencies.
# For hosted Chat, supply the selected provider key at runtime. Keep keys out of the image.

FROM oven/bun:1 AS ui-builder
WORKDIR /app
COPY package.json bun.lock ./
COPY packages/core/package.json ./packages/core/
COPY packages/react/package.json ./packages/react/
COPY packages/sessions/package.json ./packages/sessions/
COPY packages/ui/package.json ./packages/ui/
COPY packages/market-data/package.json ./packages/market-data/
COPY packages/risk/package.json ./packages/risk/
COPY packages/analytics/package.json ./packages/analytics/
COPY packages/trading-ui/package.json ./packages/trading-ui/
COPY packages/streaming/package.json ./packages/streaming/
COPY packages/trading-time/package.json ./packages/trading-time/
RUN bun install --frozen-lockfile
COPY . .
ARG PUBLIC_BRAND_ID=
ARG PUBLIC_DEEPSEEK_MODEL=
ARG NEXT_PUBLIC_BRAND_ID=charterm
ARG NEXT_PUBLIC_DEEPSEEK_MODEL=deepseek-flash
ENV PUBLIC_BRAND_ID=$PUBLIC_BRAND_ID
ENV PUBLIC_DEEPSEEK_MODEL=$PUBLIC_DEEPSEEK_MODEL
ENV NEXT_PUBLIC_BRAND_ID=$NEXT_PUBLIC_BRAND_ID
ENV NEXT_PUBLIC_DEEPSEEK_MODEL=$NEXT_PUBLIC_DEEPSEEK_MODEL
RUN bun run packages:build && bun run typecheck && bun run build

FROM rust:1-slim-bookworm AS rust-builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    libcurl4-openssl-dev \
    curl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ARG WITH_LOCAL_AI=1
ARG ORT_VERSION=1.20.1
RUN if [ "$WITH_LOCAL_AI" = "1" ]; then \
      arch="$(uname -m)" \
      && case "$arch" in \
           x86_64) ort_arch="linux-x64" ;; \
           aarch64|arm64) ort_arch="linux-aarch64" ;; \
           *) echo "Unsupported arch: $arch" >&2; exit 1 ;; \
         esac \
      && curl -fsSL "https://github.com/microsoft/onnxruntime/releases/download/v${ORT_VERSION}/onnxruntime-${ort_arch}-${ORT_VERSION}.tgz" \
         -o /tmp/ort.tgz \
      && tar -xzf /tmp/ort.tgz -C /tmp \
      && mkdir -p /opt/ort \
      && cp -a "/tmp/onnxruntime-${ort_arch}-${ORT_VERSION}/lib"/libonnxruntime.so* /opt/ort/ \
      && rm -rf /tmp/ort.tgz "/tmp/onnxruntime-${ort_arch}-${ORT_VERSION}"; \
    else \
      mkdir -p /opt/ort; \
    fi
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY lib/shell/legacy-redirects.json ./lib/shell/legacy-redirects.json
RUN mkdir -p /opt/local-ai \
  && if [ "$WITH_LOCAL_AI" = "1" ]; then \
       cargo build --release --workspace --locked \
       && cp /app/target/release/charterm_tts /app/target/release/charterm_julia /opt/local-ai/; \
     else \
       cargo build --release -p charterm_server -p charterm_ws_bridge --locked; \
     fi

FROM debian:bookworm-slim AS runner
WORKDIR /app
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV PATH="/app/target/release:${PATH}"

# Product defaults — override with -e at runtime
ENV DEEPSEEK_MODEL=deepseek-flash
ENV DEEPSEEK_REASONING_EFFORT=max

ARG WITH_LOCAL_AI=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    libcurl4 \
  && if [ "$WITH_LOCAL_AI" = "1" ]; then \
       apt-get install -y --no-install-recommends libespeak-ng1 espeak-ng-data; \
     fi \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 charterm \
  && useradd --system --uid 1001 --gid charterm charterm

COPY --from=ui-builder /app/dist/client ./dist/client
COPY --from=ui-builder /app/public ./public
COPY --from=ui-builder /app/drizzle ./drizzle
COPY --from=rust-builder /app/target/release/charterm_server ./charterm_server
COPY --from=rust-builder /app/target/release/charterm_ws_bridge ./target/release/charterm_ws_bridge
COPY --from=rust-builder /opt/local-ai/ ./target/release/
COPY --from=rust-builder /opt/ort/ /usr/local/lib/
RUN if ls /usr/local/lib/libonnxruntime.so* >/dev/null 2>&1; then ldconfig; fi

# Runtime dirs for SQLite + OHLC + TTS cache
RUN mkdir -p data .cache/forex .cache/tts \
  && chown -R charterm:charterm /app

USER charterm
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT:-3000}/healthz || exit 1

LABEL org.opencontainers.image.title="Charterm" \
      org.opencontainers.image.description="Personal forex terminal Charterm — pure-Rust server & static SPA" \
      org.opencontainers.image.licenses="UNLICENSED-PERSONAL"

CMD ["./charterm_server"]
