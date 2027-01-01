import { defineConfig, loadEnv, type RsbuildPlugin } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { pluginTailwindcss } from "@rsbuild/plugin-tailwindcss";
import { tanstackStart } from "@tanstack/react-start/plugin/rsbuild";
import http from "node:http";
import net from "node:net";
import {
  installBenignNetworkPatches,
  isBenignNetworkError,
} from "./lib/common/benign-network-errors";
import { buildDevProxyConfig } from "./lib/common/dev-proxy";

// Install shared, idempotent warning suppression & benign client-abort filters once.
installBenignNetworkPatches({ http, net, label: "rsbuild" });

const { parsed: envFile } = loadEnv({ prefixes: ["PUBLIC_", "NEXT_PUBLIC_"] });
const env = { ...process.env, ...envFile };
const deskAurora = env?.PUBLIC_DESK_AURORA || env?.NEXT_PUBLIC_DESK_AURORA || "";
const deepseekModel =
  env?.PUBLIC_DEEPSEEK_MODEL || env?.NEXT_PUBLIC_DEEPSEEK_MODEL || "deepseek-flash";
const brandId = env?.PUBLIC_BRAND_ID || env?.NEXT_PUBLIC_BRAND_ID || "charterm";
const isLowMem = process.env.RSBUILD_LOW_MEM === "1";

// Modern baseline matching Tailwind CSS v4 native support (eliminates 900+ redundant @supports CSS fallbacks)
const MODERN_BROWSERSLIST = [
  "chrome >= 111",
  "edge >= 111",
  "firefox >= 128",
  "safari >= 16.4",
];

const COLOR_MIX_SUPPORTS_PREFIX = "@supports (color:color-mix(in lab, red, red)){";

function unwrapColorMixSupports(css: string): string {
  if (!css.includes(COLOR_MIX_SUPPORTS_PREFIX)) return css;
  const out: string[] = [];
  let cursor = 0;
  while (true) {
    const idx = css.indexOf(COLOR_MIX_SUPPORTS_PREFIX, cursor);
    if (idx === -1) {
      out.push(css.slice(cursor));
      break;
    }
    out.push(css.slice(cursor, idx));
    const start = idx + COLOR_MIX_SUPPORTS_PREFIX.length;
    let depth = 1;
    let j = start;
    let inStr: string | null = null;
    while (j < css.length && depth > 0) {
      const ch = css[j];
      if (inStr) {
        if (ch === "\\") j += 1;
        else if (ch === inStr) inStr = null;
      } else if (ch === '"' || ch === "'") {
        inStr = ch;
      } else if (ch === "{") {
        depth += 1;
      } else if (ch === "}") {
        depth -= 1;
      }
      j += 1;
    }
    if (depth !== 0) return css;
    out.push(css.slice(start, j - 1));
    cursor = j;
  }
  return out.join("");
}

function stripColorMixSupportsPlugin(): RsbuildPlugin {
  return {
    name: "charterm:strip-color-mix-supports",
    setup(api) {
      api.processAssets(
        { stage: "optimize-size", environments: ["client"] },
        ({ assets, sources, compilation }) => {
          for (const [name, source] of Object.entries(assets)) {
            if (!name.endsWith(".css")) continue;
            const raw = source.source().toString();
            const next = unwrapColorMixSupports(raw);
            if (next !== raw) {
              compilation.updateAsset(name, new sources.RawSource(next));
            }
          }
        },
      );
    },
  };
}

export default defineConfig({
  plugins: [
    pluginReact(),
    pluginTailwindcss(),
    stripColorMixSupportsPlugin(),
    tanstackStart({
      spa: {
        enabled: true,
      },
    }),
  ],
  source: {
    define: {
      "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "development"),
      "process.env.PUBLIC_DESK_AURORA": JSON.stringify(deskAurora),
      "process.env.PUBLIC_DEEPSEEK_MODEL": JSON.stringify(deepseekModel),
      "process.env.PUBLIC_BRAND_ID": JSON.stringify(brandId),
      "process.env.NEXT_PUBLIC_DESK_AURORA": JSON.stringify(env?.NEXT_PUBLIC_DESK_AURORA ?? ""),
      "process.env.NEXT_PUBLIC_DEEPSEEK_MODEL": JSON.stringify(env?.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-flash"),
      "process.env.NEXT_PUBLIC_BRAND_ID": JSON.stringify(env?.NEXT_PUBLIC_BRAND_ID ?? "charterm"),
    },
  },
  environments: {
    client: {
      output: {
        overrideBrowserslist: MODERN_BROWSERSLIST,
      },
      splitChunks: {
        chunks: "async",
        // Ensure modules shared across lazy routes are always extracted instead of
        // staying inside one route chunk; otherwise TanStack Start's static import
        // closure walks shared chunk groups and hoists lazy route libs into /_desk.
        minSize: 0,
        cacheGroups: {
          libCharts: {
            name: "lib-charts",
            test: /[\\/]node_modules[\\/](d3-[^\\/]+)[\\/]/,
            priority: 20,
            chunks: "async",
            enforce: true,
          },
          libFlow: {
            name: "lib-flow",
            test: /[\\/]node_modules[\\/](@xyflow\/react|@dagrejs\/dagre)[\\/]/,
            priority: 20,
            chunks: "async",
            enforce: true,
          },
          libAssistant: {
            name: "lib-assistant",
            test: /[\\/]node_modules[\\/](@assistant-ui|@ai-sdk|streamdown|sugar-high)[\\/]/,
            priority: 20,
            chunks: "async",
            enforce: true,
          },
          libReactCore: {
            name: "lib-react-core",
            test: /[\\/]node_modules[\\/](react|react-dom|@tanstack[\\/](?:react-router|router-core|react-query|query-core|react-store|store|react-router-ssr-query|react-start|start-[^\\/]+))[\\/]/,
            priority: 30,
            chunks: "all",
            enforce: true,
          },
          libUi: {
            name: "lib-ui",
            test: /[\\/]node_modules[\\/](@base-ui|lucide-react|tailwind-variants|motion)[\\/]/,
            priority: 25,
            chunks: "async",
            enforce: true,
          },
          libBlogDiagrams: {
            name: "lib-blog-diagrams",
            test: /[\\/]node_modules[\\/](mermaid|katex|cytoscape|khroma)[\\/]/,
            priority: 20,
            chunks: "async",
            enforce: true,
          },
          defaultVendors: {
            test: /[\\/]node_modules[\\/]/,
            minChunks: 2,
            minSize: 0,
            priority: -10,
            reuseExistingChunk: true,
          },
          default: {
            // Keep tiny shared helpers with their routes instead of preloading
            // a separate request for each one. Vendor groups stay independent.
            minChunks: 2,
            minSize: 8192,
            priority: -20,
            reuseExistingChunk: true,
          },
        },
      },
    },
  },
  performance: {
    removeConsole: process.env.NODE_ENV === "production" ? ["log"] : false,
    // Disable persistent buildCache in production so SSR prerender (_shell.html)
    // never embeds stale client chunk hashes after editing UI routes/articles.
    buildCache: process.env.NODE_ENV !== "production",
  },
  output: {
    sourceMap: {
      js:
        !isLowMem && process.env.NODE_ENV === "development"
          ? "cheap-module-source-map"
          : false,
      css: !isLowMem && process.env.NODE_ENV === "development",
    },
    legalComments: "none",
  },
  tools: {
    rspack: {
      ignoreWarnings: [/supports-color/],
      module: {
        rules: [
          {
            test: /\.md$/,
            resourceQuery: /raw/,
            type: "asset/source",
          },
        ],
      },
      watchOptions: {
        ignored: [
          "**/.git/**",
          "**/node_modules/**",
          "**/data/**",
          "**/.data/**",
          "**/target/**",
          "**/.codegraph/**",
          "**/.dirac-cache/**",
          "**/.cache/**",
          "**/dist/**",
          "**/docs/**",
          "**/.tanstack/**",
          "**/models/**",
          "**/.impeccable/**",
          "**/.agents/**",
          "**/codedb.snapshot",
        ],
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    proxy: buildDevProxyConfig(process.env.CHARTERM_API_PROXY),
    setup: ({ server }) => {
      // Attach early middleware to silence aborted/reset streams on incoming requests & responses
      server.middlewares.use((req, res, next) => {
        req.on("error", (err: unknown) => {
          if (isBenignNetworkError(err)) return;
        });
        res.on("error", (err: unknown) => {
          if (isBenignNetworkError(err)) return;
        });
        if (req.socket) {
          const sock = req.socket as typeof req.socket & { __benignPatched?: boolean };
          if (!sock.__benignPatched) {
            sock.__benignPatched = true;
            req.socket.on("error", (err: unknown) => {
              if (isBenignNetworkError(err)) return;
            });
          }
        }
        next();
      });

      // Early Connect error-handling middleware
      server.middlewares.use((err: unknown, req: http.IncomingMessage, res: http.ServerResponse, next: (err?: unknown) => void) => {
        if (isBenignNetworkError(err)) {
          if (!res.headersSent && !res.writableEnded) {
            res.destroy();
          }
          return;
        }
        next(err);
      });

      if (server?.httpServer) {
        server.httpServer.on("clientError", (err: unknown, socket) => {
          if (isBenignNetworkError(err) || !socket.writable) {
            return socket.destroy();
          }
          socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
        });
      }

      // Post-setup callback: runs after built-in middlewares and SSR handler to catch any unhandled aborts
      return () => {
        server.middlewares.use((err: unknown, req: http.IncomingMessage, res: http.ServerResponse, next: (err?: unknown) => void) => {
          if (isBenignNetworkError(err)) {
            if (!res.headersSent && !res.writableEnded) {
              res.destroy();
            }
            return;
          }
          next(err);
        });
      };
    },
  },
});
