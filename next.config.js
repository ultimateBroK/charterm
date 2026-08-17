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
};

// Note: withAui(nextConfig) was removed — it attached the "use generative" loader
// to every *.ts/*.tsx file, but no module in this repo uses that directive.
// Re-wrap with `withAui` from @assistant-ui/next if you adopt "use generative".
export default nextConfig;
