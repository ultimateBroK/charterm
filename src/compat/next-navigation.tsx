import { useMemo } from "react";
import { useRouter as useTanStackRouter, useLocation } from "@tanstack/react-router";

export function usePathname(): string {
  const location = useLocation();
  return location.pathname;
}

export function useSearchParams(): URLSearchParams {
  const location = useLocation();
  return useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
}

export function useRouter() {
  const router = useTanStackRouter();

  return useMemo(
    () => ({
      push: (url: string) => router.navigate({ to: url as any }),
      replace: (url: string) => router.navigate({ to: url as any, replace: true }),
      back: () => {
        if (typeof window !== "undefined") window.history.back();
      },
      forward: () => {
        if (typeof window !== "undefined") window.history.forward();
      },
      refresh: () => router.invalidate(),
      prefetch: (url: string) => router.preloadRoute({ to: url as any }),
    }),
    [router]
  );
}
