import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next 16 blocks cross-origin dev resources (HMR/fonts) by default —
  // allow localhost and LAN hosts so browser tabs and phones get instant HMR/Fast Refresh
  allowedDevOrigins: [
    "localhost",
    "localhost:*",
    "127.0.0.1",
    "127.0.0.1:*",
    "0.0.0.0",
    "0.0.0.0:*",
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
    "*.local",
    "*.lhr.life",
    "*.lhr.rocks",
    "*.loca.lt",
    "*.pinggy.link",
    "*.trycloudflare.com",
    "*.ngrok-free.app",
    "*.ngrok.io",
    "*.ngrok-free.dev"
  ],
  // @assistant-ui packages ship precompiled ESM dist — transpilePackages would
  // force Turbopack to re-process their whole source tree on every compile
  // Sharp uses native C++/libvips modules and grammy uses Node streams — exclude from Next.js server bundling
  serverExternalPackages: ["sharp", "grammy"],
  experimental: {
    // lucide-react/recharts/date-fns are already in Next's default optimize list
    optimizePackageImports: ["@xyflow/react", "@assistant-ui/react"],
    // Persist Turbopack artifacts across `next build` runs (dev cache is on by default)
    turbopackFileSystemCacheForBuild: true,
  },
  turbopack: {
    // Silence multi-lockfile workspace root warning
    root: __dirname,
  },
  // Legacy URLs redirect to the 4 canonical hub pages (?tab= selects the subtab).
  // Query strings pass through, e.g. /analyze?symbol=X&tf=h1 → /?symbol=X&tf=h1
  async redirects() {
    return [
      { source: "/terminal", destination: "/", permanent: true },
      { source: "/analyze", destination: "/", permanent: true },
      { source: "/forecast", destination: "/?tab=forecast", permanent: true },
      { source: "/overview", destination: "/?tab=overview", permanent: true },
      { source: "/watchlist", destination: "/?tab=watchlist", permanent: true },
      { source: "/sessions", destination: "/macro", permanent: true },
      { source: "/calendar", destination: "/macro?tab=calendar", permanent: true },
      { source: "/correlation", destination: "/macro?tab=correlation", permanent: true },
      { source: "/mt5", destination: "/portfolio", permanent: true },
      { source: "/backtest", destination: "/portfolio?tab=backtest", permanent: true },
      { source: "/knowledge", destination: "/", permanent: true },
      { source: "/blog", destination: "/", permanent: true },
      { source: "/academy", destination: "/", permanent: true },
      { source: "/zen", destination: "/", permanent: true },
    ];
  },
};

// Note: withAui(nextConfig) was removed — it attached the "use generative" loader
// to every *.ts/*.tsx file, but no module in this repo uses that directive.
// Re-wrap with `withAui` from @assistant-ui/next if you adopt "use generative".
export default nextConfig;
