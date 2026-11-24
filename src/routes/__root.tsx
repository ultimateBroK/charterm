import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Tooltip as PanelTooltip } from "@/components/panelui/tooltip";
import { PwaRegister } from "@/components/pwa-register";
import { getBrand } from "@/lib/brand";
import "@/app/globals.css";

const brand = getBrand();

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
      },
      { name: "text-scale", content: "scale" },
      { title: brand.title },
      {
        name: "description",
        content:
          brand.description ||
          "Research desk: overview, watchlist, analyze, calendar, sessions + AI chat",
      },
      { name: "theme-color", content: "#000000" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "black-translucent",
      },
      { name: "apple-mobile-web-app-title", content: brand.name },
    ],
    links: [
      { rel: "manifest", href: "/manifest.json" },
      {
        rel: "icon",
        href: "/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        rel: "icon",
        href: "/favicon-96x96.png",
        sizes: "96x96",
        type: "image/png",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      {
        rel: "apple-touch-icon",
        href: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.process=window.process||{env:{}};window.global=window.global||window;",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem("charterm-theme")||localStorage.getItem("chat-lab-theme");var t=s==="light"||s==="dark"?s:"dark";var el=document.documentElement;if(t==="dark"){el.classList.add("dark");el.classList.remove("light");}else{el.classList.add("light");el.classList.remove("dark");}}catch(e){}})();`,
          }}
        />
        <HeadContent />
      </head>
      <body
        className="h-dvh bg-background text-foreground font-sans"
        suppressHydrationWarning
      >
        <PwaRegister />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="charterm-theme"
        >
          <TooltipProvider delayDuration={200}>
            <PanelTooltip.Provider delay={400}>
              <Outlet />
              <Toaster richColors position="top-center" />
            </PanelTooltip.Provider>
          </TooltipProvider>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
