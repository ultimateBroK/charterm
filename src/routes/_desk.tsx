import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DeskProviders } from "@/components/layout/desk-providers";

export const Route = createFileRoute("/_desk")({
  component: DeskLayoutComponent,
});

function DeskLayoutComponent() {
  return (
    <DeskProviders>
      <Outlet />
    </DeskProviders>
  );
}
