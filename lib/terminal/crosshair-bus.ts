/**
 * Lightweight Crosshair & Time Synchronizer Event Bus.
 * Allows independent TradingChart instances in a multi-pane layout
 * to synchronize their vertical time crosshairs and hover timestamps.
 */

export type CrosshairSyncEvent = {
  sourcePaneId: string;
  time: number | null; // UTC timestamp in seconds, or null if cursor left
  price?: number;
};

type CrosshairListener = (event: CrosshairSyncEvent) => void;

class CrosshairBus {
  private listeners = new Set<CrosshairListener>();

  subscribe(listener: CrosshairListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: CrosshairSyncEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("[CrosshairBus] Error in listener:", err);
      }
    });
  }
}

export const crosshairBus = new CrosshairBus();
