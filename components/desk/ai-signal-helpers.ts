import type { InterpretSignalResult } from "@/lib/desk/interpret-schema";

const CACHE_KEY = "desk:ai_signal_cache_v3";
const inMemoryCache = new Map<string, InterpretSignalResult>();

export function getCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
): InterpretSignalResult | null {
  const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;

  // 1. Check in-memory cache first
  const mem = inMemoryCache.get(key);
  if (mem) {
    if (mem.fetchedAt) {
      const age = Date.now() - new Date(mem.fetchedAt).getTime();
      if (age <= 2 * 60 * 60 * 1000) {
        return mem;
      }
    } else {
      return mem;
    }
  }

  // 2. Check localStorage
  const keysToTry = [CACHE_KEY, "desk:ai_signal_cache_v2", "desk:ai_signal_cache_v1"];
  for (const k of keysToTry) {
    try {
      if (typeof window === "undefined") continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const store = JSON.parse(raw);
      const cached = store[key] as InterpretSignalResult | undefined;
      if (!cached) continue;

      // Check cache age (allow 2 hours TTL)
      if (cached.fetchedAt) {
        const age = Date.now() - new Date(cached.fetchedAt).getTime();
        if (age > 2 * 60 * 60 * 1000) {
          continue;
        }
      }

      inMemoryCache.set(key, cached);
      return cached;
    } catch {
      continue;
    }
  }
  return null;
}

export function setCachedSignal(
  symbol: string,
  timeframe: string,
  locale: string,
  result: InterpretSignalResult,
) {
  const key = `${symbol.toUpperCase()}_${timeframe.toLowerCase()}_${locale.toLowerCase()}`;
  inMemoryCache.set(key, result);
  try {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(CACHE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    store[key] = result;
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

export function resolveEntryExecutionStatus(
  entryZone: string | undefined,
  invalidation: string | undefined,
  targets: string[] | undefined,
  signal: "buy" | "sell" | "wait",
  last: number,
  locale: string,
) {
  if (!entryZone || signal === "wait") return null;

  const matches = entryZone.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map(Number).filter((n) => !isNaN(n));
  if (nums.length === 0) return null;

  const entryMin = Math.min(...nums);
  const entryMax = Math.max(...nums);

  const slNum = invalidation ? parseFloat(invalidation.match(/\d+(\.\d+)?/)?.[0] || "") : NaN;
  const t1Num = targets?.[0] ? parseFloat(targets[0].match(/\d+(\.\d+)?/)?.[0] || "") : NaN;

  // 1. Check Invalidated (SL hit)
  if (!isNaN(slNum)) {
    if ((signal === "buy" && last <= slNum) || (signal === "sell" && last >= slNum)) {
      return {
        status: "invalidated",
        label: locale === "vi" ? "🚫 ĐÃ CHẠM STOP LOSS (HỦY KẾ HOẠCH)" : "🚫 STOP LOSS HIT (INVALIDATED)",
        bannerClass: "border-warn/50 bg-warn/15 text-warn",
        desc: locale === "vi" ? "Giá hiện tại đã vượt qua ngưỡng Stop Loss. Không nên mở vị thế này." : "Price has crossed the Stop Loss level. Setup is invalidated.",
      };
    }
  }

  // 2. Check In-Zone (Sweet spot)
  if (last >= entryMin && last <= entryMax) {
    return {
      status: "in_zone",
      label: locale === "vi" ? "🟢 ĐANG TRONG VÙNG ENTRY ĐẸP (VÀO LỆNH NGAY)" : "🟢 IN SWEET ENTRY ZONE (ENTER NOW)",
      bannerClass: "border-bull/50 bg-bull/15 text-bull font-extrabold",
      desc: locale === "vi" ? "Giá thị trường đang nằm trực tiếp trong vùng giá kế hoạch. Thời điểm lý tưởng để khớp lệnh." : "Current price is directly inside the planned limit zone. Ideal entry window.",
    };
  }

  // 3. BUY Direction logic
  if (signal === "buy") {
    if (last < entryMin) {
      return {
        status: "pending",
        label: locale === "vi" ? "⏳ CHỜ PRICE RETEST / PULLBACK VỀ VÙNG MUA" : "⏳ AWAITING PULLBACK TO ENTRY ZONE",
        bannerClass: "border-info/40 bg-info/10 text-info font-bold",
        desc: locale === "vi" ? `Giá hiện tại đang thấp hơn vùng mua. Nên đặt lệnh Limit Chờ tại [${entryMin} - ${entryMax}].` : `Price is below entry zone. Recommended to place Limit Order in entry range.`,
      };
    }
    // last > entryMax -> Check if extended towards T1
    if (!isNaN(t1Num) && t1Num > entryMax) {
      const totalMove = t1Num - entryMax;
      const currentMove = last - entryMax;
      if (currentMove / totalMove > 0.3) {
        return {
          status: "extended",
          label: locale === "vi" ? "⚠️ GIÁ ĐÃ CHẠY QUÁ VỊ THẾ ĐẸP (KHÔNG MUA ĐUỔI - FOMO)" : "⚠️ MISSED SWEET ENTRY - PRICE EXTENDED",
          bannerClass: "border-warn/50 bg-warn/15 text-warn font-extrabold",
          desc: locale === "vi" ? `Giá đã tăng mạnh quá xa vùng Mua chuẩn. Tỉ lệ Risk:Reward không còn tốt, nên kiên nhẫn đứng ngoài chờ setup mới.` : `Price has moved significantly towards T1. R:R is no longer favorable. Avoid chasing market price.`,
        };
      }
    }
    return {
      status: "pending",
      label: locale === "vi" ? "⏳ CHỜ GIÁ HỒI VỀ VÙNG MUA" : "⏳ AWAITING ENTRY PULLBACK",
      bannerClass: "border-info/40 bg-info/10 text-info font-bold",
      desc: locale === "vi" ? "Nên đặt lệnh Mua Limit trong vùng Entry được tính toán." : "Consider placing a Buy Limit order in the planned entry zone.",
    };
  }

  // 4. SELL Direction logic
  if (signal === "sell") {
    if (last > entryMax) {
      return {
        status: "pending",
        label: locale === "vi" ? "⏳ CHỜ GIÁ RALLY / HỒI LÊN VÙNG BÁN" : "⏳ AWAITING RALLY TO ENTRY ZONE",
        bannerClass: "border-info/40 bg-info/10 text-info font-bold",
        desc: locale === "vi" ? `Giá hiện tại đang cao hơn vùng bán. Nên đặt lệnh Sell Limit Chờ tại [${entryMin} - ${entryMax}].` : `Price is above entry zone. Recommended to place Sell Limit Order in entry range.`,
      };
    }
    // last < entryMin -> Check if extended towards T1
    if (!isNaN(t1Num) && t1Num < entryMin) {
      const totalMove = entryMin - t1Num;
      const currentMove = entryMin - last;
      if (currentMove / totalMove > 0.3) {
        return {
          status: "extended",
          label: locale === "vi" ? "⚠️ GIÁ ĐÃ GIẢM SÂU QUÁ VỊ THẾ ĐẸP (KHÔNG BÁN ĐUỔI - FOMO)" : "⚠️ MISSED SWEET ENTRY - PRICE EXTENDED",
          bannerClass: "border-warn/50 bg-warn/15 text-warn font-extrabold",
          desc: locale === "vi" ? `Giá đã giảm sụt quá xa vùng Bán chuẩn. Tỉ lệ Risk:Reward không còn tốt, không nên bán đuổi theo thị trường.` : `Price has dropped significantly towards T1. R:R is no longer favorable. Avoid chasing market price.`,
        };
      }
    }
    return {
      status: "pending",
      label: locale === "vi" ? "⏳ CHỜ GIÁ HỒI LÊN VÙNG BÁN" : "⏳ AWAITING ENTRY RALLY",
      bannerClass: "border-info/40 bg-info/10 text-info font-bold",
      desc: locale === "vi" ? "Nên đặt lệnh Bán Limit trong vùng Entry được tính toán." : "Consider placing a Sell Limit order in the planned entry zone.",
    };
  }

  return null;
}
