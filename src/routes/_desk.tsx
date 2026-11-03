import { createFileRoute, Outlet } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { DeskProviders } from "@/components/layout/desk-providers";
import { isLocale, LOCALE_STORAGE_KEY, type Locale } from "@/lib/i18n";

const getDeskLocaleServer = createServerFn({ method: "GET" }).handler(
  async (): Promise<Locale | null> => {
    try {
      // Dynamic import: @tanstack/react-start/server contains server-only code that must not leak into client bundle
      const { getCookie } = await import("@tanstack/react-start/server");
      const cookie = getCookie(LOCALE_STORAGE_KEY);
      return isLocale(cookie) ? cookie : null;
    } catch {
      return null;
    }
  },
);

export const Route = createFileRoute("/_desk")({
  loader: async () => {
    const serverLocale = await getDeskLocaleServer();
    return { serverLocale };
  },
  component: DeskLayoutComponent,
});

function DeskLayoutComponent() {
  const { serverLocale } = Route.useLoaderData();
  return (
    <DeskProviders initialLocale={serverLocale ?? undefined}>
      <Outlet />
    </DeskProviders>
  );
}
