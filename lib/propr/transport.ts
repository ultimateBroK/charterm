import { spawn } from "node:child_process";

const DEFAULT_CURL_TIMEOUT_MS = 10_000;
const CURL_HOST_PREF_TTL_MS = 5 * 60_000;
const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const CURL_META_MARKER = "\n__PROPR_CURL_META__:";
const curlPreferredHosts = new Map<string, number>();

export function resetProprTransportCache(): void {
  curlPreferredHosts.clear();
}

function shouldPreferCurl(hostKey: string): boolean {
  if (!hostKey) return false;
  const expiresAt = curlPreferredHosts.get(hostKey);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    curlPreferredHosts.delete(hostKey);
    return false;
  }
  return true;
}

function markPreferCurl(hostKey: string): void {
  if (!hostKey) return;
  curlPreferredHosts.set(hostKey, Date.now() + CURL_HOST_PREF_TTL_MS);
}

function getHostKey(url: string): string {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return "";
  }
}

export function isCloudflareHtmlChallenge(status: number, headers: Headers, bodyText: string): boolean {
  if (status !== 403) return false;
  const server = headers.get("server")?.toLowerCase() ?? "";
  const contentType = headers.get("content-type")?.toLowerCase() ?? "";
  const trimmed = bodyText.trimStart().toLowerCase();
  const isHtml = contentType.includes("text/html") || trimmed.startsWith("<html") || trimmed.startsWith("<!doctype");
  if (!isHtml) return false;
  return server.includes("cloudflare") || trimmed.includes("403 forbidden") || trimmed.includes("cloudflare");
}

function escapeCurlConfigValue(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t");
}

function isLoopbackUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1" || hostname === "[::1]";
  } catch {
    return false;
  }
}

function buildCurlConfig(options: {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
}): string {
  const maxTimeSec = Math.max(1, Math.ceil(options.timeoutMs / 1000));
  const lines: string[] = [
    "silent",
    "show-error",
    ...(isLoopbackUrl(options.url) ? ['noproxy = "*"'] : []),
    `url = "${escapeCurlConfigValue(options.url)}"`,
    `request = "${escapeCurlConfigValue(options.method)}"`,
    `max-time = ${maxTimeSec}`,
    `write-out = "${escapeCurlConfigValue(CURL_META_MARKER)}%{http_code}"`,
  ];

  for (const [key, val] of Object.entries(options.headers)) {
    if (!val) continue;
    lines.push(`header = "${escapeCurlConfigValue(`${key}: ${val}`)}"`);
  }

  if (options.body !== undefined) {
    lines.push(`data-binary = "${escapeCurlConfigValue(options.body)}"`);
  }

  return `${lines.join("\n")}\n`;
}

export async function execCurlFetch(
  url: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  },
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const timeoutMs = init.timeoutMs ?? DEFAULT_CURL_TIMEOUT_MS;
  const configText = buildCurlConfig({
    url,
    method,
    headers: init.headers ?? {},
    body: init.body,
    timeoutMs,
  });

  return await new Promise<Response>((resolve, reject) => {
    const child = spawn("curl", ["--config", "-"], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore kill error
      }
      reject(new Error(`Propr curl request timed out after ${timeoutMs}ms`));
    }, timeoutMs + 1_000);
    timer.unref?.();

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutChunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderrChunks.push(chunk);
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      const rawOut = Buffer.concat(stdoutChunks).toString("utf-8");
      const rawErr = Buffer.concat(stderrChunks).toString("utf-8").trim();
      const markerIdx = rawOut.lastIndexOf(CURL_META_MARKER);

      if (markerIdx === -1) {
        reject(new Error(rawErr || `curl exited with code ${code ?? "unknown"}`));
        return;
      }

      const bodyText = rawOut.slice(0, markerIdx);
      const statusStr = rawOut.slice(markerIdx + CURL_META_MARKER.length).trim();
      const status = Number.parseInt(statusStr, 10);

      if (!Number.isFinite(status) || status <= 0) {
        reject(new Error(rawErr || `curl returned invalid HTTP status: ${statusStr}`));
        return;
      }

      if (status === 204 || status === 304) {
        resolve(new Response(null, { status }));
        return;
      }

      const isHtml = bodyText.trimStart().toLowerCase().startsWith("<html");
      resolve(
        new Response(bodyText, {
          status,
          headers: {
            "Content-Type": isHtml ? "text/html; charset=utf-8" : "application/json; charset=utf-8",
          },
        }),
      );
    });

    child.stdin.on("error", () => {
      // ignore EPIPE if child exited early
    });
    child.stdin.end(configText, "utf-8");
  });
}

export interface ProprFetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Executes an HTTP request for Propr endpoints.
 * Falls back transparently to system `curl` (passing secrets via stdin config)
 * when Node/Bun `fetch` is blocked at the Cloudflare edge by TLS fingerprinting,
 * and retries transient idempotent GET/HEAD failures once with jitter.
 */
async function executeSingleProprFetch(url: string, init: ProprFetchInit, canRetry: boolean): Promise<Response> {
  const hostKey = getHostKey(url);
  if (shouldPreferCurl(hostKey)) {
    return execCurlFetch(url, init);
  }

  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: init.headers,
    ...(init.body !== undefined ? { body: init.body } : {}),
    signal: AbortSignal.timeout(init.timeoutMs ?? DEFAULT_CURL_TIMEOUT_MS),
  });

  if (!canRetry || res.status !== 403) {
    return res;
  }

  const bodyText = await res.text();
  if (!isCloudflareHtmlChallenge(res.status, res.headers, bodyText)) {
    return new Response(bodyText, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  }

  try {
    const curlRes = await execCurlFetch(url, init);
    if (curlRes.status === 204 || curlRes.status === 304) {
      markPreferCurl(hostKey);
      return curlRes;
    }
    const curlBody = await curlRes.text();
    if (!isCloudflareHtmlChallenge(curlRes.status, curlRes.headers, curlBody)) {
      markPreferCurl(hostKey);
    }
    return new Response(curlBody, {
      status: curlRes.status,
      statusText: curlRes.statusText,
      headers: curlRes.headers,
    });
  } catch {
    return new Response(bodyText, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  }
}

function resolveRetryDelayMs(res?: Response): number {
  const jitter = 150 + Math.floor(Math.random() * 150);
  if (!res || res.status !== 429) return jitter;
  const raw = res.headers.get("retry-after");
  const sec = raw ? Number(raw) : NaN;
  if (Number.isFinite(sec) && sec > 0) {
    return Math.min(1_500, Math.max(150, Math.round(sec * 1_000)));
  }
  return jitter;
}

export async function proprFetch(url: string, init: ProprFetchInit): Promise<Response> {
  if (init.fetchImpl) {
    return init.fetchImpl(url, {
      method: init.method ?? "GET",
      headers: init.headers,
      ...(init.body !== undefined ? { body: init.body } : {}),
      signal: AbortSignal.timeout(init.timeoutMs ?? DEFAULT_CURL_TIMEOUT_MS),
    });
  }

  const method = (init.method ?? "GET").toUpperCase();
  const canRetry = method === "GET" || method === "HEAD";

  try {
    const res = await executeSingleProprFetch(url, init, canRetry);
    if (canRetry && RETRYABLE_HTTP_STATUSES.has(res.status)) {
      await new Promise((r) => setTimeout(r, resolveRetryDelayMs(res)));
      return executeSingleProprFetch(url, init, canRetry);
    }
    return res;
  } catch (err) {
    if (!canRetry) throw err;
    await new Promise((r) => setTimeout(r, resolveRetryDelayMs()));
    return executeSingleProprFetch(url, init, canRetry);
  }
}
