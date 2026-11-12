import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_desk/playbook")({
  beforeLoad: ({ location }) => {
    const raw = location.searchStr ?? "";
    const search = raw ? (raw.startsWith("?") ? raw : `?${raw}`) : "";
    throw redirect({
      href: `/model-lab${search}`,
      statusCode: 308,
    });
  },
});
