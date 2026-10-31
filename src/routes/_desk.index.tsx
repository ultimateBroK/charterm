import { createFileRoute } from "@tanstack/react-router";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";

export const Route = createFileRoute("/_desk/")({
  component: TerminalCanvas,
});
