import type { QueryClient } from "@tanstack/react-query";
import {
  ClientOnly,
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { ThemeProvider } from "@/components/theme-provider";
import { Toast } from "@/components/panelui/toast";
import { Tooltip } from "@/components/panelui/tooltip";
import { PwaRegister } from "@/components/pwa-register";
import { getBrand } from "@/lib/brand";
import { appToaster } from "@/lib/ui/toaster";
import "@/src/globals.css";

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
      { rel: "manifest", href: "/manifest.json?v=5" },
      {
        rel: "icon",
        href: "/favicon-32x32.png?v=5",
        sizes: "32x32",
        type: "image/png",
      },
      {
        rel: "icon",
        href: "/favicon-96x96.png?v=5",
        sizes: "96x96",
        type: "image/png",
      },
      { rel: "icon", href: "/favicon.svg?v=5", type: "image/svg+xml" },
      {
        rel: "apple-touch-icon",
        href: "/apple-touch-icon.png?v=5",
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
            __html: `(function(){try{var s=localStorage.getItem("charterm-theme")||localStorage.getItem("chat-lab-theme");var t=s==="light"||s==="dark"?s:"dark";var el=document.documentElement;if(t==="dark"){el.classList.add("dark");el.classList.remove("light");}else{el.classList.add("light");el.classList.remove("dark");}var pxMap={compact:16,standard:17,large:18};var palMap={emerald_crimson:1,emerald_amber:1,emerald_gold_red:1,deep_emerald_red:1};var ts=null;var pal="emerald_crimson";try{var ls=JSON.parse(localStorage.getItem("charterm:settings")||"{}");if(ls&&pxMap[ls.textScale])ts=ls.textScale;if(ls&&palMap[ls.colorPalette])pal=ls.colorPalette;}catch(e){}if(!ts){try{var ca=JSON.parse(localStorage.getItem("desk_chart_appearance_v1")||"{}");if(ca&&pxMap[ca.textScale])ts=ca.textScale;}catch(e){}}el.setAttribute("data-palette",pal);el.style.fontSize=(pxMap[ts]||17)+"px";}catch(e){}})();`,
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
          <Tooltip.Provider delay={300}>
            <Toast.Provider
              position="top-center"
              effect="timer"
              toastManager={appToaster}
              topOffsetClassName="[--toast-top-offset:calc(2.875rem+env(safe-area-inset-top,0px))] md:[--toast-top-offset:calc(2.25rem+env(safe-area-inset-top,0px))] pointer-fine:[--toast-top-offset:calc(2rem+env(safe-area-inset-top,0px))]"
            >
              {/* The prerendered SPA shell has no page content, even on warm deep links. */}
              <ClientOnly>
                <Outlet />
              </ClientOnly>
            </Toast.Provider>
          </Tooltip.Provider>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
