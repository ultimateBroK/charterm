import { withAui } from "@assistant-ui/next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next 16 blocks cross-origin dev resources (HMR/fonts) by default —
  // allow LAN hosts so phones on the same network can test the dev server
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  transpilePackages: ["@assistant-ui/react", "@assistant-ui/react-ai-sdk"],
  // Gate TradFi is pure HTTP fetch; no node-native deps needed
  serverExternalPackages: [],
  experimental: {
    optimizePackageImports: ["lucide-react", "@xyflow/react", "@assistant-ui/react", "recharts"],
  },
  turbopack: {
    // Silence multi-lockfile workspace root warning
    root: __dirname,
  },
};

export default withAui(nextConfig);
