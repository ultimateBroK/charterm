"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronsUpDownIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { offsetToTrigger, sanitizeDecimalInput, triggerToOffset, type OffsetUnit } from "@/components/shell/context-rail/propr-order-math";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Table } from "@/components/panelui/table";
import { Tabs } from "@/components/panelui/tabs";
import { formatSignedUsd } from "@charterm/ui/format";
import { cn } from "@/lib/utils";
import type { TpSlEditorModel } from "./propr-tpsl-editor";
import { StackedInputBox } from "./stacked-input-box";

export function PartialPositionEditor({ model }: { model: TpSlEditorModel }) {
  const {
    state, cachedPartialDrafts, isCompact, assetMeta, side, refPrice, quantityBase,
    numericInputClass, isVi, isBuy, shouldReduceMotion, smoothEase, tabContentClass,
  } = model;

  const renderPartialEditorCard = (kind: "tp" | "sl") => {
    const draft =
      state.partialDraft?.kind === kind
        ? state.partialDraft
        : cachedPartialDrafts[kind];
    if (!draft) return null;
    const isTp = kind === "tp";

    return (
      <Frame variant="plain" className="mt-0">
        <Frame.Panel
          className={cn(
            "rounded-xl flex flex-col divide-y-0",
            isCompact
              ? "border-0! shadow-none! bg-background/50 p-1.5 gap-1"
              : "border border-border bg-card/85 p-2.5 gap-2",
          )}
        >
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.triggerPrice}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2);
                  const num = Number(val);
                  const off = triggerToOffset({
                    kind,
                    side,
                    entryPrice: refPrice,
                    triggerPrice: num,
                    quantityBase,
                    unit: draft.offsetUnit,
                  });
                  state.setPartialDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          triggerPrice: val,
                          offsetValue: off != null && off > 0 ? off.toFixed(2) : "",
                        }
                      : null,
                  );
                }}
                aria-label={`${isTp ? "Take profit" : "Stop loss"} trigger price`}
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label={isTp ? "Gain" : "Loss"}
              hint="Offset"
              headerAction={
                draft.offsetUnit === "percent" && state.partialDraftComputed.estPnl != null ? (
                  <span
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      state.partialDraftComputed.estPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {formatSignedUsd(state.partialDraftComputed.estPnl)}
                  </span>
                ) : draft.offsetUnit === "usd" && state.partialDraftComputed.distancePct != null ? (
                  <span
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      state.partialDraftComputed.distancePct >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {`${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    state.setPartialDraft((prev) => {
                      if (!prev) return null;
                      const nextUnit: OffsetUnit = prev.offsetUnit === "percent" ? "usd" : "percent";
                      const trig = Number(prev.triggerPrice);
                      const nextOff =
                        Number.isFinite(trig) && trig > 0
                          ? triggerToOffset({
                              kind,
                              side,
                              entryPrice: refPrice,
                              triggerPrice: trig,
                              quantityBase,
                              unit: nextUnit,
                            })
                          : null;
                      return {
                        ...prev,
                        offsetUnit: nextUnit,
                        offsetValue: nextOff != null && nextOff > 0 ? nextOff.toFixed(2) : prev.offsetValue,
                      };
                    })
                  }
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                >
                  <span>{draft.offsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.offsetValue}
                onFocus={() => state.setPartialOffsetFocused(true)}
                onBlur={() => state.setPartialOffsetFocused(false)}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, 2);
                  const num = Number(val);
                  const trig = offsetToTrigger({
                    kind,
                    side,
                    entryPrice: refPrice,
                    offsetValue: num,
                    quantityBase,
                    unit: draft.offsetUnit,
                  });
                  state.setPartialDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          offsetValue: val,
                          triggerPrice:
                            trig != null && trig > 0
                              ? trig.toFixed(assetMeta.priceDecimals)
                              : prev.triggerPrice,
                        }
                      : null,
                  );
                }}
                aria-label={`${isTp ? "Gain" : "Loss"} offset`}
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Size"
              hint={
                state.partialDraftComputed.qtyBase > 0
                  ? `${state.partialDraftComputed.qtyBase} ${assetMeta.base}`
                  : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    state.setPartialDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            sizeUnit: prev.sizeUnit === "percent" ? "base" : "percent",
                          }
                        : null,
                    )
                  }
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                >
                  <span>{draft.sizeUnit === "percent" ? "%" : assetMeta.base}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder=""
                value={draft.sizeValue}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(
                    e.target.value,
                    draft.sizeUnit === "percent" ? 2 : 6,
                  );
                  state.setPartialDraft((prev) => (prev ? { ...prev, sizeValue: val } : null));
                }}
                aria-label="Partial level size"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={draft.limitPrice}
                onChange={(e) => {
                  const val = sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2);
                  state.setPartialDraft((prev) => (prev ? { ...prev, limitPrice: val } : null));
                }}
                aria-label="Optional limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>

          {isCompact ? (
            <div className="flex items-center justify-between gap-2 text-micro px-0.5 tabular-nums">
              <span className="text-muted-foreground">
                Dist:{" "}
                <strong className="font-semibold text-foreground">
                  {state.partialDraftComputed.distancePct != null
                    ? `${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`
                    : "—"}
                </strong>
              </span>
              <span className="text-muted-foreground">
                {isTp ? "Est. PnL:" : "Est. Loss:"}{" "}
                <strong
                  className={cn(
                    "font-semibold",
                    state.partialDraftComputed.estPnl == null
                      ? "text-foreground"
                      : state.partialDraftComputed.estPnl >= 0
                        ? "text-bull"
                        : "text-bear",
                  )}
                >
                  {state.partialDraftComputed.estPnl != null
                    ? formatSignedUsd(state.partialDraftComputed.estPnl)
                    : "—"}
                </strong>
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 text-micro px-0.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Distance</span>
                <span className="font-mono tabular-nums text-foreground">
                  {state.partialDraftComputed.distancePct != null
                    ? `${state.partialDraftComputed.distancePct >= 0 ? "+" : ""}${state.partialDraftComputed.distancePct.toFixed(2)}%`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {isTp ? "Est. profit" : "Est. loss"}
                </span>
                <span
                  className={cn(
                    "font-mono tabular-nums font-medium",
                    state.partialDraftComputed.estPnl == null
                      ? "text-foreground"
                      : state.partialDraftComputed.estPnl >= 0
                        ? "text-bull"
                        : "text-bear",
                  )}
                >
                  {state.partialDraftComputed.estPnl != null
                    ? formatSignedUsd(state.partialDraftComputed.estPnl)
                    : "—"}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size={isCompact ? "xs" : "sm"}
              onClick={() => state.setPartialDraft(null)}
            >
              {isVi ? "Hủy" : "Cancel"}
            </Button>
            <Button
              type="button"
              variant="default"
              size={isCompact ? "xs" : "sm"}
              disabled={
                !draft.triggerPrice ||
                Number(draft.triggerPrice) <= 0 ||
                state.partialDraftComputed.qtyBase <= 0
              }
              onClick={state.savePartialDraft}
              className="bg-bull text-bull-foreground border-bull/50 hover:not-disabled:bg-bull/90 font-semibold"
            >
              {isVi ? "Lưu" : "Save"}
            </Button>
          </div>
        </Frame.Panel>
      </Frame>
    );
  };

  function partialMetrics(row: (typeof state.partialTps)[number]) {
    const px = Number(row.triggerPrice) || 0;
    const qty = Number(row.qtyBase) || 0;
    const delta = refPrice > 0 && px > 0 ? (isBuy ? px - refPrice : refPrice - px) : 0;
    return {
      px, qty, sizeUsd: px * qty,
      deltaPct: refPrice > 0 ? delta / refPrice * 100 : 0,
      estPnl: qty > 0 ? delta * qty : 0,
    };
  }

  const renderPartialSection = (kind: "tp" | "sl") => {
    const isTp = kind === "tp";
    const rows = isTp ? state.partialTps : state.partialSls;
    const setRows = isTp ? state.setPartialTps : state.setPartialSls;
    const hasRows = rows.length > 0;
    const headCellClass =
"h-7 px-2 first:ps-3! last:pe-3! text-micro font-medium text-foreground/70";
    const dataCellClass = "py-1.5 px-2 first:ps-3! last:pe-3! tabular-nums whitespace-nowrap";

    const isDraftOpen = state.partialDraft?.kind === kind;

    if (isCompact) {
      return (
        <div className="flex flex-col gap-1 w-full min-w-0">
          {/* Persistent single-row header */}
          <div className="flex items-center justify-between gap-2 px-2 h-7 rounded-lg bg-background/45">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={cn("text-micro font-semibold", isTp ? "text-bull" : "text-bear")}>
                {isTp ? "Take Profit" : "Stop Loss"}
              </span>
              <span className="text-micro font-sans tabular-nums text-muted-foreground">
                ({rows.length}/5)
              </span>
            </div>
            <div
              className={cn(
                "transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isDraftOpen ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100",
              )}
              aria-hidden={isDraftOpen || undefined}
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                tabIndex={isDraftOpen ? -1 : undefined}
                disabled={rows.length >= 5}
                onClick={() => state.openPartialDraft(kind)}
                className="h-5.5 px-2 gap-1 text-micro font-semibold text-foreground backdrop-blur-none hover:bg-muted/60 transition-colors"
              >
                <PlusIcon className="size-3" />
                <span>{isTp ? "Add TP" : "Add SL"}</span>
              </Button>
            </div>
          </div>

          <CollapsibleContent open={hasRows} keepMountedAfterOpen fast>
            <Table
              density="compact"
              containerClassName={cn(
                "w-full overflow-x-auto rounded-lg bg-background/40",
                rows.length > 2 && "max-h-[108px] overflow-y-auto scrollbar-thin",
              )}
            >
                  <Table.Header>
                    <Table.Row className="bg-muted/35 border-b-0 hover:bg-muted/35">
                      <Table.Head className={headCellClass}>Trigger</Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Δ%
                      </Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Qty {assetMeta.base}
                      </Table.Head>
                      <Table.Head align="end" className={headCellClass}>
                        Size
                      </Table.Head>
                      <Table.Head align="end" className={cn(headCellClass, "pe-1.5!")}>
                        {isTp ? "Est. PnL" : "Est. Loss"}
                      </Table.Head>
                      <Table.Head className="h-7 w-7 ps-0! last:pe-2.5!" aria-label="Actions" />
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    <AnimatePresence initial={false}>
                      {rows.map((row) => {
                        const { px, qty, deltaPct, sizeUsd, estPnl } = partialMetrics(row);
                        return (
                          <Table.Row
                            key={row.id}
                            render={
                              <motion.tr
                                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -8 }}
                                transition={{
                                  duration: shouldReduceMotion ? 0 : 0.16,
                                  ease: smoothEase,
                                }}
                              />
                            }
                            className="text-micro font-sans tabular-nums border-border/40"
                          >
                            <Table.Cell className={dataCellClass}>
                              <div className="flex flex-col leading-tight">
                                <span>${row.triggerPrice}</span>
                                {row.limitPrice ? (
                                  <span className="text-micro text-muted-foreground">
                                    Lim ${row.limitPrice}
                                  </span>
                                ) : null}
                              </div>
                            </Table.Cell>
                            <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                              {refPrice > 0 ? `${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}%` : "—"}
                            </Table.Cell>
                            <Table.Cell align="end" className={dataCellClass}>
                              {row.qtyBase}
                            </Table.Cell>
                            <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                              ${sizeUsd.toFixed(0)}
                            </Table.Cell>
                            <Table.Cell
                              align="end"
                              className={cn(
                                dataCellClass,
                                "pe-1.5!",
                                isTp ? "text-bull" : "text-bear",
                              )}
                            >
                              {estPnl !== 0 ? formatSignedUsd(estPnl, 1) : "—"}
                            </Table.Cell>
                            <Table.Cell className="py-1 ps-0! last:pe-2! text-end">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                                aria-label={isTp ? "Remove take profit level" : "Remove stop loss level"}
                                className="size-6 text-muted-foreground hover:text-bear"
                              >
                                <Trash2Icon className="size-3" />
                              </Button>
                            </Table.Cell>
                          </Table.Row>
                        );
                      })}
                    </AnimatePresence>
                  </Table.Body>
                </Table>
          </CollapsibleContent>

          <CollapsibleContent open={isDraftOpen} keepMountedAfterOpen fast innerClassName="pt-1 pb-0.5">
            {renderPartialEditorCard(kind)}
          </CollapsibleContent>
        </div>
      );
    }

    const showTable = hasRows || !(isCompact && isDraftOpen);

    return (
      <div className={cn("flex flex-col w-full min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
        <span className={cn("text-micro font-semibold", isTp ? "text-bull" : "text-bear")}>
          {isTp ? "Take Profit" : "Stop Loss"}
        </span>
        {showTable && (
          <Table
            density="compact"
            containerClassName="w-full overflow-x-auto rounded-lg border border-border/75 bg-muted/20"
          >
            <Table.Header>
              <Table.Row className="bg-muted/35 border-b-0 hover:bg-muted/35">
                <Table.Head className={headCellClass}>Trigger</Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Δ%
                </Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Qty {assetMeta.base}
                </Table.Head>
                <Table.Head align="end" className={headCellClass}>
                  Size
                </Table.Head>
                <Table.Head
                  align="end"
                  className={cn(headCellClass, hasRows && "pe-1.5!")}
                >
                  {isTp ? "Est. PnL" : "Est. Loss"}
                </Table.Head>
                {hasRows && <Table.Head className="h-7 w-7 ps-0! last:pe-2.5!" aria-label="Actions" />}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {!hasRows ? (
                <Table.Row className="hover:bg-transparent">
                  <Table.Cell
                    colSpan={5}
                    className={cn(
                      "px-3! text-center text-micro text-muted-foreground",
                      isCompact ? "py-2" : "py-3.5",
                    )}
                  >
                    {isTp ? "No take profit levels yet" : "No stop loss levels yet"}
                  </Table.Cell>
                </Table.Row>
              ) : (
                rows.map((row) => {
                  const { px, qty, deltaPct, sizeUsd, estPnl } = partialMetrics(row);
                  return (
                    <Table.Row
                      key={row.id}
                      render={
                        <motion.tr
                          initial={shouldReduceMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.16,
                            ease: smoothEase,
                          }}
                        />
                      }
                      className="text-micro font-sans tabular-nums border-border/60"
                    >
                      <Table.Cell className={dataCellClass}>
                        <div className="flex flex-col leading-tight">
                          <span>${row.triggerPrice}</span>
                          {row.limitPrice ? (
                            <span className="text-micro text-muted-foreground">
                              Lim ${row.limitPrice}
                            </span>
                          ) : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                        {refPrice > 0 ? `${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}%` : "—"}
                      </Table.Cell>
                      <Table.Cell align="end" className={dataCellClass}>
                        {row.qtyBase}
                      </Table.Cell>
                      <Table.Cell align="end" className={cn(dataCellClass, "text-muted-foreground")}>
                        ${sizeUsd.toFixed(0)}
                      </Table.Cell>
                      <Table.Cell
                        align="end"
                        className={cn(
                          dataCellClass,
                          "pe-1.5!",
                          isTp ? "text-bull" : "text-bear",
                        )}
                      >
                        {estPnl !== 0 ? formatSignedUsd(estPnl, 1) : "—"}
                      </Table.Cell>
                      <Table.Cell className="py-1.5 ps-0! last:pe-2.5! text-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                          aria-label={isTp ? "Remove take profit level" : "Remove stop loss level"}
                          className="size-6 text-muted-foreground hover:text-bear"
                        >
                          <Trash2Icon className="size-3" />
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  );
                })
              )}
            </Table.Body>
          </Table>
        )}

        <div className="relative w-full min-w-0 min-h-8">
          <motion.div
            initial={false}
            animate={{ opacity: state.partialDraft?.kind === kind ? 0 : 1 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.14, ease: smoothEase }}
            className={cn(
              "absolute inset-x-0 top-0 w-full",
              state.partialDraft?.kind === kind && "pointer-events-none select-none",
            )}
            aria-hidden={state.partialDraft?.kind === kind}
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              fullWidth
              tabIndex={state.partialDraft?.kind === kind ? -1 : undefined}
              disabled={rows.length >= 5}
              onClick={() => state.openPartialDraft(kind)}
              className="h-8 border-dashed border-border bg-muted/40 hover:not-disabled:bg-muted/60 transition-colors duration-150 text-foreground text-xs font-medium"
            >
              <PlusIcon className="size-3.5" />
              <span>{isTp ? "Add take profit" : "Add stop loss"}</span>
              <span className="text-foreground/65 font-mono">({rows.length}/5)</span>
            </Button>
          </motion.div>

          <CollapsibleContent open={state.partialDraft?.kind === kind} keepMountedAfterOpen fast className="relative z-10">
            {renderPartialEditorCard(kind)}
          </CollapsibleContent>
        </div>
      </div>
    );
  };
  return (
    <>
      {/* Tab 3: Partial / Partial Position */}
      <Tabs.Content
        keepMounted
        value="partial"
        className={tabContentClass}
      >
        {renderPartialSection("tp")}
        {renderPartialSection("sl")}
      </Tabs.Content>
    </>
  );
}
