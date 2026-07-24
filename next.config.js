import { withAui } from "@assistant-ui/next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@assistant-ui/react", "@assistant-ui/react-ai-sdk"],
  // Gate TradFi is pure HTTP fetch; no node-native deps needed
  serverExternalPackages: [],
  turbopack: {
    // Silence multi-lockfile workspace root warning
    root: __dirname,
  },
};

export default withAui(nextConfig);
