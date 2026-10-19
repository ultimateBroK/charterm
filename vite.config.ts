import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  Object.assign(process.env, env);

  return {
    resolve: {
      tsconfigPaths: true,
      alias: {
        "next/link": path.resolve(__dirname, "./src/compat/next-link.tsx"),
        "next/navigation": path.resolve(__dirname, "./src/compat/next-navigation.tsx"),
        "next/dynamic": path.resolve(__dirname, "./src/compat/next-dynamic.tsx"),
        "next/server": path.resolve(__dirname, "./src/compat/next-server.ts"),
      },
    },
    define: {
      "process.env.NEXT_PUBLIC_DESK_AURORA": JSON.stringify(env.NEXT_PUBLIC_DESK_AURORA || ""),
      "process.env.NEXT_PUBLIC_DEEPSEEK_MODEL": JSON.stringify(env.NEXT_PUBLIC_DEEPSEEK_MODEL || "deepseek-flash"),
      "process.env.NEXT_PUBLIC_BRAND_ID": JSON.stringify(env.NEXT_PUBLIC_BRAND_ID || "chat-lab"),
      "process.env.NEXT_PUBLIC_DESK_V2": JSON.stringify(env.NEXT_PUBLIC_DESK_V2 || "1"),
    },
    plugins: [
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
    server: {
      host: "0.0.0.0",
      port: 3000,
    },
  };
});
