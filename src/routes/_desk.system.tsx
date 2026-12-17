import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { detectLocale } from "@/lib/i18n";

const SystemHealthPage = lazy(() =>
  import("@/components/system/system-health-page").then((m) => ({
    default: m.SystemHealthPage,
  })),
);

export const Route = createFileRoute("/_desk/system")({
  head: () => {
    const isVi = detectLocale() === "vi";
    return {
      meta: [
        {
          title: isVi
            ? "Thiết bị & Hệ thống | Charterm"
            : "System Health & Device | Charterm",
        },
        {
          name: "description",
          content: isVi
            ? "Giám sát thiết bị trình duyệt, hiệu năng CPU/RAM/Ổ đĩa/Nhiệt độ/Mạng và trạng thái dịch vụ Charterm."
            : "Live browser device telemetry, host CPU/RAM/Disk/Thermal/Network health, and Charterm service diagnostics.",
        },
      ],
    };
  },
  component: SystemRoute,
});

function SystemRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <SystemHealthPage />
    </Suspense>
  );
}
