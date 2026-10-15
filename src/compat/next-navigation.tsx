import { useMemo } from "react";
import { useRouter as useTanStackRouter, useLocation } from "@tanstack/react-router";

export function usePathname(): string {
  try {
    const location = useLocation();
    return location?.pathname || (typeof window !== "undefined" ? window.location.pathname : "/");
  } catch {
    return typeof window !== "undefined" ? window.location.pathname : "/";
  }
}

export function useSearchParams(): URLSearchParams {
  try {
    const location = useLocation();
    const searchStr =
      location?.searchStr ?? (typeof window !== "undefined" ? window.location.search : "");
    return useMemo(() => new URLSearchParams(searchStr || ""), [searchStr]);
  } catch {
    return useMemo(
      () =>
        new URLSearchParams(
          typeof window !== "undefined" ? window.location.search : ""
        ),
      []
    );
  }
}

export function useRouter() {
  try {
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
  } catch {
    return useMemo(
      () => ({
        push: (url: string) => {
          if (typeof window !== "undefined") window.location.href = url;
        },
        replace: (url: string) => {
          if (typeof window !== "undefined") window.location.replace(url);
        },
        back: () => {
          if (typeof window !== "undefined") window.history.back();
        },
        forward: () => {
          if (typeof window !== "undefined") window.history.forward();
        },
        refresh: () => {},
        prefetch: () => Promise.resolve(),
      }),
      []
    );
  }
}
