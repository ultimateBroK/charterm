import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DeskProviders } from "@/components/layout/desk-providers";
import { isLocale, LOCALE_STORAGE_KEY, type Locale } from "@/lib/i18n";

function readClientLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${LOCALE_STORAGE_KEY}=([^;]+)`),
    );
    const fromCookie = match?.[1] ? decodeURIComponent(match[1]) : null;
    if (isLocale(fromCookie)) return fromCookie;
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/_desk")({
  validateSearch: (search: Record<string, unknown>): Record<string, unknown> => search,
  loader: async () => {
    return { serverLocale: readClientLocale() };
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
