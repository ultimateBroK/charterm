import { toUnixSeconds } from "@/lib/forex/candle";

/** Only announce a just-confirmed signal as the live feed advances. */
export function shouldAlertXauSignal<
  T extends { time: number; confirmedAt: number },
>(
  signal: T | undefined,
  liveTime: number,
  liveClosed: boolean,
  previousClose: number,
  now: number,
): signal is T {
  if (!signal || signal.confirmedAt <= previousClose) return false;
  const age = now - signal.confirmedAt;
  const time = toUnixSeconds(liveTime);
  return (
    age >= 0 &&
    age < 60 &&
    (time === signal.confirmedAt || (liveClosed && time === signal.time))
  );
}
