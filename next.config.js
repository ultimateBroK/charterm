import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next 16 blocks cross-origin dev resources (HMR/fonts) by default —
  // allow LAN hosts so phones on the same network can test the dev server
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // @assistant-ui packages ship precompiled ESM dist — transpilePackages would
  // force Turbopack to re-process their whole source tree on every compile
  // Gate TradFi is pure HTTP fetch; no node-native deps needed
  serverExternalPackages: [],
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
