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
    const location = useLocation();

    return useMemo(
      () => ({
        push: (url: string) => {
          const [baseWithoutHash, hash] = url.split("#");
          const [rawPath, searchStr] = baseWithoutHash.split("?");
          const search = searchStr
            ? Object.fromEntries(new URLSearchParams(searchStr).entries())
            : undefined;
          return router.navigate({
            to: (rawPath || location?.pathname || "/") as any,
            search: search as any,
            hash,
            viewTransition: true,
          });
        },
        replace: (url: string) => {
          const [baseWithoutHash, hash] = url.split("#");
          const [rawPath, searchStr] = baseWithoutHash.split("?");
          const search = searchStr
            ? Object.fromEntries(new URLSearchParams(searchStr).entries())
            : undefined;
          return router.navigate({
            to: (rawPath || location?.pathname || "/") as any,
            search: search as any,
            hash,
            replace: true,
            viewTransition: true,
          });
        },
        back: () => {
          if (typeof window !== "undefined") window.history.back();
        },
        forward: () => {
          if (typeof window !== "undefined") window.history.forward();
        },
        refresh: () => router.invalidate(),
        prefetch: (url: string) => {
          const [baseWithoutHash] = url.split("#");
          const [rawPath, searchStr] = baseWithoutHash.split("?");
          const search = searchStr
            ? Object.fromEntries(new URLSearchParams(searchStr).entries())
            : undefined;
          return router.preloadRoute({
            to: (rawPath || location?.pathname || "/") as any,
            search: search as any,
          });
        },
      }),
      [router, location?.pathname]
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
