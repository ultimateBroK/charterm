"use client";
import { Tabs } from "@/components/panelui/tabs";
import {
  ContractDetailsShell,
  ContractSessionCard,
} from "@/components/trading/contract-details-shell";
import { type Snapshot } from "@/lib/gate/demo";

import { money } from "./demo-format";

export function ContractDetailsBody({
  spec,
  quote,
  maximum,
  precision,
  price,
  hoursTz,
  setHoursTz,
  formatBoundary,
  boundaryTs,
  vi,
}: {
  spec: Snapshot["spec"];
  quote: Snapshot["quote"];
  maximum: number;
  precision: number;
  price: (n?: number | null) => string;
  hoursTz: "local" | "server";
  setHoursTz: (tz: "local" | "server") => void;
  formatBoundary: (ts: number, tz: "local" | "server") => string;
  boundaryTs: number | null | undefined;
  vi: boolean;
}) {
  const isFutures = spec.market === "futures";
  const fundingHours = spec.fundingIntervalSec ? Math.round(spec.fundingIntervalSec / 3600) : 8;
  const rows: [string, string][] = isFutures
    ? [
        [
          vi ? "Quy mô / đơn vị" : "Contract scale",
          String(spec.contract ?? 1),
        ],
        ["Tick size", (1 / 10 ** precision).toFixed(precision)],
        [
          vi ? "Tối thiểu / tối đa" : "Min / Max size",
          `${spec.min / 100} / ${maximum / 100}`,
        ],
        [vi ? "Bước khối lượng" : "Volume step", `${spec.step / 100}`],
        [vi ? "Tiền ký quỹ" : "Settlement", spec.currency ?? "USDT"],
        ["Taker fee", `${(spec.fee / 10000).toFixed(3)}%`],
        [
          "Funding rate",
          quote?.fundingRate != null
            ? `${(quote.fundingRate * 100).toFixed(4)}%`
            : spec.fundingRate != null
              ? `${(spec.fundingRate * 100).toFixed(4)}%`
              : "—",
        ],
        [vi ? "Chu kỳ Funding" : "Funding interval", `${fundingHours}h`],
        ...(spec.quantoMultiplier
          ? ([["Quanto mult.", spec.quantoMultiplier]] as [string, string][])
          : []),
        ["Mark price", price(quote?.mark)],
        ["Index price", price(quote?.index)],
        ["Stop-out", "50.00%"],
      ]
    : [
    [
      vi ? "Quy mô hợp đồng" : "Contract size",
      String(spec.contract ?? 10 ** precision),
    ],
    ["Tick size", (1 / 10 ** precision).toFixed(precision)],
    [
      vi ? "Lot tối thiểu / tối đa" : "Min / Max lot",
      `${spec.min / 100} / ${maximum / 100}`,
    ],
    [vi ? "Bước khối lượng" : "Volume step", `${spec.step / 100} lot`],
    [vi ? "Khoảng cách tối thiểu" : "Min. distance", price(spec.distance)],
    [vi ? "Tiền thanh toán" : "Settlement", spec.currency ?? "USD"],
    ...(spec.currency && spec.currency !== "USD"
      ? ([[`${spec.currency} → USD`, String(spec.fx / 1e8)]] as [
          string,
          string,
        ][])
      : []),
    ["Commission / lot", money(spec.fee / 10000)],
    ...(spec.minimumFee
      ? ([[vi ? "Phí tối thiểu" : "Minimum fee", money(spec.minimumFee)]] as [
          string,
          string,
        ][])
      : []),
    [
      vi ? "Loại swap" : "Swap type",
      spec.percentage
        ? vi
          ? "Theo %"
          : "Percentage"
        : vi
          ? "Theo điểm"
          : "By Points",
    ],
    [
      "Swap B / S",
      [spec.long, spec.short]
        .map((r) => String(r / 1e6) + (spec.percentage ? "%" : ""))
        .join(" / "),
    ],
    [
      "Swap ×3",
      spec.triple
        ? (vi
            ? ["", "T2", "T3", "T4", "T5", "T6"]
            : ["", "Mon", "Tue", "Wed", "Thu", "Fri"])[spec.triple]
        : "—",
    ],
    [
      vi ? "Múi giờ" : "Time zone",
      `GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}`,
    ],
    ["Stop-out", "50.00%"],
  ];
  const updatedText = spec.fetched
    ? new Date(spec.fetched).toLocaleString(vi ? "vi-VN" : "en-GB")
    : "—";

  return (
    <ContractDetailsShell
      layout="grid"
      sessionCard={
        quote ? (
          <ContractSessionCard
            title={vi ? "Trạng thái phiên" : "Session status"}
            headerRight={
              <Tabs
                variant="segmented"
                value={hoursTz}
                onValueChange={(next) => {
                  if (next === "local" || next === "server") setHoursTz(next);
                }}
                className="gap-0"
              >
                <Tabs.List aria-label={vi ? "Múi giờ phiên" : "Session timezone"} className="rounded-lg p-0.5">
                  <Tabs.Trigger value="local" className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                    {vi ? "Giờ máy" : "Local"}
                  </Tabs.Trigger>
                  <Tabs.Trigger value="server" className="h-5.5 rounded-md px-2 font-mono text-micro font-medium">
                    GMT{spec.offset >= 0 ? "+" : ""}{spec.offset}
                  </Tabs.Trigger>
                </Tabs.List>
              </Tabs>
            }
            columns={[
              {
                label: vi ? "Tài sản" : "Category",
                value: quote.category ?? "CFD",
                mono: true,
              },
              {
                label: vi ? "Trạng thái" : "Status",
                value: (
                  <span
                    className={
                      "inline-flex items-center gap-1 font-sans font-semibold truncate " +
                      (quote.open ? "text-bull" : "text-muted-foreground")
                    }
                  >
                    <span
                      aria-hidden="true"
                      className={
                        "size-1.5 shrink-0 rounded-full " +
                        (quote.open ? "bg-bull" : "bg-muted-foreground")
                      }
                    />
                    {quote.open ? (vi ? "Đang mở" : "Open") : vi ? "Đóng cửa" : "Closed"}
                  </span>
                ),
              },
              {
                label: quote.open
                  ? vi
                    ? "Đóng lúc"
                    : "Closes at"
                  : vi
                    ? "Mở lại lúc"
                    : "Reopens at",
                value: boundaryTs ? formatBoundary(boundaryTs, hoursTz) : "—",
                mono: true,
                title: boundaryTs
                  ? `${formatBoundary(boundaryTs, hoursTz)}${hoursTz === "server" ? ` GMT${spec.offset >= 0 ? "+" : ""}${spec.offset}` : ""}`
                  : undefined,
              },
            ]}
          />
        ) : undefined
      }
      rows={rows}
      footer={
        <div className="sm:col-span-2 flex items-center justify-between gap-2 px-3 py-1.5 text-micro bg-muted/25 dark:bg-white/[0.02]">
          <span className="font-sans text-muted-foreground">{vi ? "Cập nhật" : "Updated"}</span>
          <span className="font-mono tabular-nums text-muted-foreground">{updatedText}</span>
        </div>
      }
    />
  );
}
