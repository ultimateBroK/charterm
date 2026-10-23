export type AutoSignalConfig = {
  enabled: boolean;
  selectedPairs: string[];
  timeframe: "m5" | "m15" | "m30" | "h1";
  minConfluenceScore: number; // e.g. 65, 70, 75, 80
  sendChart: boolean;
  scanIntervalMinutes: number;
  /** Skip dispatch ±N minutes around a high-impact event for the pair's currencies */
  newsWindowMinutes?: number;
  /** Only dispatch when Pure Price Action 2026 Playbook Grade A setup (>= 7/9) triggers */
  playbookOnly?: boolean;
};

export const AVAILABLE_AUTO_SIGNAL_PAIRS = [
  { symbol: "XAUUSD", name: "Gold / US Dollar", category: "Commodities" },
  { symbol: "EURUSD", name: "Euro / US Dollar", category: "Major Forex" },
  { symbol: "GBPUSD", name: "British Pound / US Dollar", category: "Major Forex" },
  { symbol: "USDJPY", name: "US Dollar / Japanese Yen", category: "Major Forex" },
  { symbol: "BTCUSD", name: "Bitcoin / US Dollar", category: "Crypto" },
  { symbol: "ETHUSD", name: "Ethereum / US Dollar", category: "Crypto" },
  { symbol: "AUDUSD", name: "Australian Dollar / US Dollar", category: "Major Forex" },
  { symbol: "USDCAD", name: "US Dollar / Canadian Dollar", category: "Major Forex" },
  { symbol: "GBPJPY", name: "British Pound / Japanese Yen", category: "Cross Forex" },
  { symbol: "EURJPY", name: "Euro / Japanese Yen", category: "Cross Forex" },
];

export const DEFAULT_AUTO_SIGNAL_CONFIG: AutoSignalConfig = {
  enabled: false,
  selectedPairs: ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"],
  timeframe: "m15",
  minConfluenceScore: 70,
  sendChart: true,
  scanIntervalMinutes: 15,
  newsWindowMinutes: 45,
};
