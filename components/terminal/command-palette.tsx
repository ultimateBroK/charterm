"use client";

import {
  ClockIcon,
  ActivityIcon,
  BookOpenCheckIcon,
  BookOpenIcon,
  CpuIcon,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Command } from "@/components/panelui/command";
import { ProductLogo } from "@/components/brand/product-logo";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";
import { useDeskContext } from "@/components/layout/desk-providers";
import { DEFAULT_FOREX_DATA_SOURCE, dataSourceLabel } from "@/lib/forex/data-source";
import { getSourceAssetDisplayName } from "@/lib/forex/source-catalog-types";
import { useSourceSymbols } from "@/hooks/use-source-symbols";

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  onSelectSymbol?: (symbol: string) => void;
  onSelectTimeframe?: (tf: string) => void;
}

const TIMEFRAMES = [
  { id: "m1", vi: "Khung 1 Phút (/1m)", en: "1-Minute Timeframe (/1m)", subVi: "Scalping siêu ngắn", subEn: "Ultra-short scalping", kw: ["1m", "m1", "1min", "scalp"] },
  { id: "m5", vi: "Khung 5 Phút (/5m)", en: "5-Minute Timeframe (/5m)", subVi: "Khung thực thi chuẩn SMC & Silver Bullet", subEn: "Execution frame for SMC & Silver Bullet", kw: ["5m", "m5", "5min"] },
  { id: "m15", vi: "Khung 15 Phút (/15m)", en: "15-Minute Timeframe (/15m)", subVi: "Khung vào lệnh và kiểm tra CHOCH", subEn: "Entry & CHOCH confirmation frame", kw: ["15m", "m15", "15min"] },
  { id: "h1", vi: "Khung 1 Giờ (/1h)", en: "1-Hour Timeframe (/1h)", subVi: "Khung định hướng cấu trúc chính (HTF)", subEn: "Main structural trend & HTF context", kw: ["1h", "h1", "hour"] },
  { id: "h4", vi: "Khung 4 Giờ (/4h)", en: "4-Hour Timeframe (/4h)", subVi: "Cấu trúc Swing & Vùng tranh chấp lớn", subEn: "Swing structure & major liquidity zones", kw: ["4h", "h4"] },
  { id: "d1", vi: "Khung Daily (/1d)", en: "Daily Timeframe (/1d)", subVi: "Xu hướng ngày và Daily Bias", subEn: "Daily trend & Daily Bias", kw: ["d1", "1d", "daily", "ngay"] },
] as const;

export function CommandPalette({
  isOpen,
  onClose,
  onOpen,
  onSelectSymbol,
  onSelectTimeframe,
}: CommandPaletteProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const navigate = useNavigate();
  const deskCtx = useDeskContext();
  const dataSource = deskCtx?.settings.dataSource ?? DEFAULT_FOREX_DATA_SOURCE;
  const { symbols: sourceSymbols } = useSourceSymbols(dataSource, isOpen);

  return (
    <Command.Dialog
      open={isOpen}
      hotkey="mod+k"
      onOpenChange={(next) => {
        if (next) onOpen?.();
        else onClose();
      }}
    >
      <Command label={isVi ? "Bảng lệnh nhanh" : "Command Palette"}>
        <Command.Input
          icon={<ProductLogo markClassName="size-5" showName={false} />}
          placeholder={
            isVi
              ? "Gõ để tìm cặp tiền hoặc khung giờ (/15m)..."
              : "Type to search symbols or timeframes (/15m)..."
          }
        />
        <Command.List>
          <Command.Group heading={isVi ? "Điều hướng" : "Navigation"}>
            <Command.Item
              value="nav-playbook"
              icon={<BookOpenCheckIcon className="size-4" />}
              subtitle={
                isVi
                  ? "Phễu 8 tầng, scorecard A+ và kiểm chứng 100 lệnh"
                  : "8-stage funnel, A+ scorecard, and 100-trade audit"
              }
              kind="Hub"
              keywords={["playbook", "price action", "scorecard", "dca", "a+"]}
              onSelect={() => {
                navigate({ to: "/playbook" });
                onClose();
              }}
            >
              {isVi ? "Mở Price Action Playbook 2026" : "Open Price Action Playbook 2026"}
            </Command.Item>
            <Command.Item
              value="nav-algo"
              icon={<CpuIcon className="size-4" />}
              subtitle={
                isVi
                  ? "Algo Lab: Tự động quét tìm chiến thuật PA/SMC có lãi & Walk-Forward"
                  : "Algo Lab: Pure PA/SMC strategy builder, discovery & Monte Carlo"
              }
              kind="Hub"
              keywords={["algo", "backtest", "discovery", "optimizer", "ea", "pine", "strategy"]}
              onSelect={() => {
                navigate({ to: "/algo" });
                onClose();
              }}
            >
              {isVi ? "Mở Algo Lab (Giao dịch thuật toán)" : "Open Algo Lab (Algorithmic Builder)"}
            </Command.Item>
            <Command.Item
              value="nav-blog"
              icon={<BookOpenIcon className="size-4" />}
              subtitle={
                isVi
                  ? "21 bài chuyên khảo cấu trúc thị trường, AI và thể chế"
                  : "21 research essays on market structure, AI, and macro"
              }
              kind="Hub"
              keywords={["blog", "articles", "research", "khao cuu", "bai viet"]}
              onSelect={() => {
                navigate({ to: "/blog" });
                onClose();
              }}
            >
              {isVi ? "Mở Khảo Cứu & Blog" : "Open Research Blog"}
            </Command.Item>
          </Command.Group>

          <Command.Group heading={isVi ? "Khung thời gian" : "Timeframes"}>
            {TIMEFRAMES.map((tf) => (
              <Command.Item
                key={tf.id}
                value={`tf-${tf.id}`}
                icon={<ClockIcon className="size-4" />}
                subtitle={isVi ? tf.subVi : tf.subEn}
                kind="TF"
                keywords={tf.kw}
                onSelect={() => {
                  onSelectTimeframe?.(tf.id);
                  onClose();
                }}
              >
                {isVi ? tf.vi : tf.en}
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group
            heading={
              isVi
                ? `Cặp tiền & Tài sản · ${dataSourceLabel(dataSource)} (${sourceSymbols.length})`
                : `Instruments · ${dataSourceLabel(dataSource)} (${sourceSymbols.length})`
            }
          >
            {sourceSymbols.map((inst) => {
              const displaySym = getSourceAssetDisplayName(inst);
              return (
                <Command.Item
                  key={`${inst.source}-${inst.symbol}`}
                  value={`sym-${inst.symbol}`}
                  icon={<ActivityIcon className="size-4" />}
                  subtitle={
                    inst.providerSymbol && inst.providerSymbol !== displaySym
                      ? `${inst.providerSymbol} · Decimals: ${inst.decimals}`
                      : `Decimals: ${inst.decimals}`
                  }
                  kind={inst.assetClass.toUpperCase()}
                  keywords={[
                    displaySym.toLowerCase(),
                    inst.symbol.toLowerCase(),
                    inst.label.toLowerCase(),
                    inst.providerSymbol.toLowerCase(),
                    inst.assetClass.toLowerCase(),
                  ]}
                  onSelect={() => {
                    onSelectSymbol?.(inst.symbol);
                    onClose();
                  }}
                >
                  {`${displaySym} — ${inst.label}`}
                </Command.Item>
              );
            })}
          </Command.Group>

          <Command.Empty>
            {isVi
              ? "Không tìm thấy lệnh hoặc cặp tiền phù hợp."
              : "No matching command or symbol found."}
          </Command.Empty>
        </Command.List>

        <Command.Footer lead={`${getBrand().name} · ${isVi ? "Bảng lệnh" : "Launcher"}`}>
          <Command.FooterAction keys={["↑", "↓"]}>
            {isVi ? "Di chuyển" : "Navigate"}
          </Command.FooterAction>
          <Command.FooterDivider />
          <Command.FooterAction keys={["↵"]}>
            {isVi ? "Chọn" : "Select"}
          </Command.FooterAction>
        </Command.Footer>
      </Command>
    </Command.Dialog>
  );
}
