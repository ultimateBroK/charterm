import { createFileRoute, useLocation } from "@tanstack/react-router";
import { DeskProviders } from "@/components/layout/desk-providers";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";
import { DemoContext, useDemoSession } from "@/lib/gate/use-demo";
import { detectLocale } from "@/lib/i18n";
import "@/components/gate/demo.css";

function DemoTerminal() {
  const search = useLocation({ select: (location) => location.searchStr });
  const symbol = (
    new URLSearchParams(search).get("symbol") || "XAUUSD"
  ).toUpperCase();
  const session = useDemoSession(symbol);
  return (
    <DemoContext.Provider value={session}>
      <DeskProviders initialLocale={detectLocale()}>
        <TerminalCanvas />
      </DeskProviders>
    </DemoContext.Provider>
  );
}
export const Route = createFileRoute("/demo")({
  validateSearch: (search: Record<string, unknown>) => search,
  head: () => ({ meta: [{ title: "Demo Trading · Gate | Charterm" }] }),
  component: DemoTerminal,
});
