import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
} from "@/lib/lab-settings";
import { readProprAccount } from "@/lib/propr/account-query";

const PortfolioQuantPage = lazy(() =>
  import("@/components/portfolio/portfolio-quant-page").then((m) => ({
    default: m.PortfolioQuantPage,
  }))
);

export const Route = createFileRoute("/_desk/portfolio")({
  loader: ({ context, location }) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(location.searchStr);
    if (params.get("tab") === "gate" || params.get("mode") === "demo" || params.get("mode") === "exness") return;
    const tracking = sanitizeTrackingAccountPreference(
      loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
    );
    if (tracking.mode === "propr") {
      void readProprAccount(context.queryClient, tracking.proprAccountId, {
        staleTime: 15_000,
      }).catch(() => {});
    }
  },
  component: PortfolioRoute,
});

function PortfolioRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <PortfolioQuantPage />
    </Suspense>
  );
}
