/** Map FF country / FXEmpire slug / currency code → ISO currency. */
const COUNTRY_TO_CURRENCY: Record<string, string> = {
  USD: "USD",
  EUR: "EUR",
  GBP: "GBP",
  JPY: "JPY",
  AUD: "AUD",
  CAD: "CAD",
  CHF: "CHF",
  NZD: "NZD",
  CNY: "CNY",
  CNH: "CNH",
  // ISO 3166-1 alpha-2 country codes (TradingView / Biquote)
  US: "USD",
  EU: "EUR",
  DE: "EUR",
  FR: "EUR",
  IT: "EUR",
  ES: "EUR",
  NL: "EUR",
  PT: "EUR",
  EE: "EUR",
  GB: "GBP",
  JP: "JPY",
  AU: "AUD",
  CA: "CAD",
  CH: "CHF",
  NZ: "NZD",
  CN: "CNY",
  // full names + FXEmpire slugs
  "united states": "USD",
  "united-states": "USD",
  "euro zone": "EUR",
  "eurozone": "EUR",
  "euro-area": "EUR",
  "euro area": "EUR",
  germany: "EUR",
  france: "EUR",
  italy: "EUR",
  spain: "EUR",
  netherlands: "EUR",
  "united kingdom": "GBP",
  "united-kingdom": "GBP",
  uk: "GBP",
  japan: "JPY",
  australia: "AUD",
  canada: "CAD",
  switzerland: "CHF",
  "new zealand": "NZD",
  "new-zealand": "NZD",
  china: "CNY",
  "hong kong": "HKD",
  "hong-kong": "HKD",
  HKD: "HKD",
  singapore: "SGD",
  SGD: "SGD",
  "south korea": "KRW",
  "south-korea": "KRW",
  KRW: "KRW",
  "south africa": "ZAR",
  "south-africa": "ZAR",
  ZAR: "ZAR",
  mexico: "MXN",
  MXN: "MXN",
  india: "INR",
  INR: "INR",
  brazil: "BRL",
  BRL: "BRL",
  poland: "PLN",
  PLN: "PLN",
  sweden: "SEK",
  SEK: "SEK",
  norway: "NOK",
  NOK: "NOK",
  turkey: "TRY",
  TRY: "TRY",
  jordan: "JOD",
  JOD: "JOD",
  malaysia: "MYR",
  MYR: "MYR",
  estonia: "EUR",
  portugal: "EUR",
  "saudi arabia": "SAR",
  "saudi-arabia": "SAR",
  SAR: "SAR",
  georgia: "GEL",
  GEL: "GEL",
  moldova: "MDL",
  MDL: "MDL",
  angola: "AOA",
  AOA: "AOA",
};

export function mapCountryToCurrency(country: string): string {
  const raw = country.trim();
  const upper = raw.toUpperCase();
  if (COUNTRY_TO_CURRENCY[upper]) return COUNTRY_TO_CURRENCY[upper]!;
  const lower = raw.toLowerCase();
  if (COUNTRY_TO_CURRENCY[lower]) return COUNTRY_TO_CURRENCY[lower]!;
  // already a 3-letter code
  if (/^[A-Z]{3}$/i.test(raw)) return upper;
  return upper || "UNK";
}

/** Currencies that typically move a forex symbol. */
export function currenciesForSymbol(symbol: string): string[] {
  const s = symbol.toUpperCase().replace(/[^A-Z]/g, "");
  if (s === "XAUUSD" || s === "XAGUSD") return ["USD"];
  if (s.length >= 6) {
    return [s.slice(0, 3), s.slice(3, 6)];
  }
  return [];
}
