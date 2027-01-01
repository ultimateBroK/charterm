import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_desk/exness")({
  validateSearch: (search: Record<string, unknown>) => search,
  head: () => ({ meta: [{ title: "Exness Trading - Charterm" }] }),
  component: () => null,
});
