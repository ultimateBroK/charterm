import { RollingNumber } from "@/components/panelui/rolling-number";

const SIGNED_USD = {
  style: "currency",
  currency: "USD",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
} as const;

export function DockPnl({ value }: { value: number }) {
  return <RollingNumber value={value} format={SIGNED_USD} duration={320} />;
}
