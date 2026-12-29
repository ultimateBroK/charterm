import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_desk/demo")({
  validateSearch: (search: Record<string, unknown>) => search,
  head: () => ({ meta: [{ title: "Demo Trading (Gate) - Charterm" }] }),
  component: () => null,
});
