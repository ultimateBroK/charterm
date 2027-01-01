import { useEffect, useRef } from "react";
import {
  PREPARE_SIGNAL_ORDER_EVENT,
  type PrepareSignalOrderDetail,
} from "@/lib/desk/signals-client";

export function usePrepareSignalOrder(
  symbol: string,
  onPrepare: (detail: PrepareSignalOrderDetail) => void,
) {
  const onPrepareRef = useRef(onPrepare);
  onPrepareRef.current = onPrepare;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const targetSymbol = symbol.toUpperCase();
    const listener = (e: Event) => {
      const detail = (e as CustomEvent<PrepareSignalOrderDetail | undefined>).detail;
      if (!detail || detail.symbol.toUpperCase() !== targetSymbol) return;
      onPrepareRef.current(detail);
    };
    window.addEventListener(PREPARE_SIGNAL_ORDER_EVENT, listener);
    return () => window.removeEventListener(PREPARE_SIGNAL_ORDER_EVENT, listener);
  }, [symbol]);
}
