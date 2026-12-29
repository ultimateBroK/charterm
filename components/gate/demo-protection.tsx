"use client";

import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Tabs } from "@/components/panelui/tabs";
import { lotSizeFromRisk } from "@/lib/gate/demo";
import type { DemoTicketModel } from "./demo-desk";

export function DemoProtection({ model }: { model: DemoTicketModel }) {
  const {
    sl, tp, setSl, setTp, setNotice, vi, points, convertProtection, slInputId, tpInputId, entry,
    ticket, badStops, spec, equityBase, lev, freeMargin, maximum, setSizeUnit, setLots,
  } = model;

  return (
    <>
      {/* TP / SL Section */}
      <div className="grid gap-1.5 border-t border-border/50 pt-2.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <div className="flex items-center gap-2">
            <strong className="font-medium text-foreground/90">TP / SL</strong>
            {(sl || tp) && (
              <button
                type="button"
                className="text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={() => {
                  setSl("");
                  setTp("");
                  setNotice("");
                }}
              >
                {vi ? "Xóa" : "Clear"}
              </button>
            )}
          </div>
          <Tabs
            variant="segmented"
            value={points ? "points" : "price"}
            onValueChange={(next) => next && convertProtection(next === "points")}
            className="gap-0"
          >
            <Tabs.List aria-label={vi ? "Đơn vị TP/SL" : "TP/SL unit"} className="rounded-lg p-0.5">
              <Tabs.Trigger value="price" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {vi ? "Giá" : "Price"}
              </Tabs.Trigger>
              <Tabs.Trigger value="points" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                {vi ? "Điểm" : "Points"}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1">
            <Label htmlFor={slInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bear" />
              {vi ? "Cắt lỗ" : "Stop loss"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={slInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (vi ? "Điểm" : "Points") : (vi ? "Giá SL" : "SL price")}
                value={sl}
                onChange={(e) => setSl(e.target.value)}
              />
            </Input.Group>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={tpInputId} className="inline-flex items-center gap-1.5 text-micro text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull" />
              {vi ? "Chốt lời" : "Take profit"}
            </Label>
            <Input.Group size="md" className="rounded-xl">
              <Input
                id={tpInputId}
                inputMode="decimal"
                className="font-mono text-caption font-semibold tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
                placeholder={points ? (vi ? "Điểm" : "Points") : (vi ? "Giá TP" : "TP price")}
                value={tp}
                onChange={(e) => setTp(e.target.value)}
              />
            </Input.Group>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-micro text-muted-foreground shrink-0">
            {vi ? "Tính lot theo rủi ro" : "Risk sizing"}
          </span>
          <div className="flex items-center gap-1">
            {([0.25, 0.5, 1] as const).map((pct) => {
              const hasValidRiskSl =
                Boolean(entry && ticket.sl && ticket.sl > 0 && ticket.sl !== entry && !badStops);
              const computed = hasValidRiskSl
                ? lotSizeFromRisk(spec, entry, ticket.sl!, equityBase, pct, lev, freeMargin, maximum)
                : 0;
              return (
                <Button
                  key={pct}
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={!hasValidRiskSl || computed <= 0}
                  title={
                    !hasValidRiskSl
                      ? vi
                        ? "Nhập SL hợp lệ để tự tính lot theo % rủi ro"
                        : "Enter a valid SL to size lot by equity risk %"
                      : computed <= 0
                        ? vi
                          ? "Ngân sách rủi ro nhỏ hơn lot tối thiểu"
                          : "Risk budget is below minimum lot"
                        : `${pct}% = ${(computed / 100).toFixed(2)} lot`
                  }
                  onClick={() => {
                    if (computed <= 0) return;
                    setSizeUnit("lots");
                    setLots((computed / 100).toFixed(2));
                    setNotice("");
                  }}
                  className="h-5 px-1.5 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                >
                  {pct}%
                </Button>
              );
            })}
          </div>
        </div>
      </div>

    </>
  );
}
