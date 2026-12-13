import { defineConfig, loadEnv } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { pluginTailwindcss } from "@rsbuild/plugin-tailwindcss";
import { tanstackStart } from "@tanstack/react-start/plugin/rsbuild";
import Module from "node:module";
import http from "node:http";
import net from "node:net";
import {
  installBenignNetworkPatches,
  isBenignNetworkError,
} from "./lib/common/benign-network-errors";
import { buildDevProxyConfig } from "./lib/common/dev-proxy";

// Patch Rsbuild dev SSR runner: it strips "node:" from resolved external specifiers,
// which breaks "node:sqlite" because Node only exposes SQLite under the "node:" prefix.
const anyModule = Module as any;
const origResolveFilename = anyModule._resolveFilename;
const origLoad = anyModule._load;
if (origResolveFilename && origLoad) {
  anyModule._resolveFilename = function (request: string, ...args: any[]) {
    if (request === "sqlite") return "node:sqlite";
    return origResolveFilename.call(this, request, ...args);
  };
  anyModule._load = function (request: string, ...args: any[]) {
    if (request === "sqlite" || request === "node:sqlite") {
      return origLoad.call(this, "node:sqlite", ...args);
    }
    return origLoad.call(this, request, ...args);
  };
}

// Install shared, idempotent warning suppression & benign client-abort filters once.
installBenignNetworkPatches({ http, net, label: "rsbuild" });

const { parsed: envFile } = loadEnv({ prefixes: ["NEXT_PUBLIC_"] });
const env = { ...process.env, ...envFile };
const isLowMem = process.env.RSBUILD_LOW_MEM === "1";

// Modern baseline matching Tailwind CSS v4 native support (eliminates 900+ redundant @supports CSS fallbacks)
const MODERN_BROWSERSLIST = [
  "chrome >= 111",
  "edge >= 111",
  "firefox >= 128",
  "safari >= 16.4",
];

export default defineConfig({
  plugins: [
    pluginReact(),
    pluginTailwindcss(),
    tanstackStart({
      spa: {
        enabled: true,
      },
    }),
  ],
  source: {
    define: {
      "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "development"),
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
        cacheGroups: {
          libCharts: {
            name: "lib-charts",
            test: /[\\/]node_modules[\\/](recharts|d3-[^\\/]+)[\\/]/,
            priority: 20,
            chunks: "all",
          },
          libFlow: {
            name: "lib-flow",
            test: /[\\/]node_modules[\\/](@xyflow\/react|@dagrejs\/dagre)[\\/]/,
            priority: 20,
            chunks: "all",
          },
          libAssistant: {
            name: "lib-assistant",
            test: /[\\/]node_modules[\\/](@assistant-ui|@ai-sdk|streamdown|sugar-high)[\\/]/,
            priority: 20,
            chunks: "all",
          },
          libReactCore: {
            name: "lib-react-core",
            test: /[\\/]node_modules[\\/](react|react-dom|@tanstack)[\\/]/,
            priority: 20,
            chunks: "all",
          },
          libBlogDiagrams: {
            name: "lib-blog-diagrams",
            test: /[\\/]node_modules[\\/](mermaid|katex|cytoscape|khroma)[\\/]/,
            priority: 20,
            chunks: "async",
          },
        },
      },
    },
  },
  performance: {
    removeConsole: process.env.NODE_ENV === "production" ? ["log"] : false,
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
        if (req.socket && !(req.socket as any).__benignPatched) {
          (req.socket as any).__benignPatched = true;
          req.socket.on("error", (err: unknown) => {
            if (isBenignNetworkError(err)) return;
          });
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
