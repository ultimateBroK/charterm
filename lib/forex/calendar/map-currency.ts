/** Map FF "country" field (usually currency code) to ISO currency. */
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
  // occasional full names
  "united states": "USD",
  "euro zone": "EUR",
  "eurozone": "EUR",
  "united kingdom": "GBP",
  japan: "JPY",
  australia: "AUD",
  canada: "CAD",
  switzerland: "CHF",
  "new zealand": "NZD",
  china: "CNY",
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
  if (s === "XAUUSD" || s === "XAGUSD" || s === "DXY") return ["USD"];
  if (s.length >= 6) {
    return [s.slice(0, 3), s.slice(3, 6)];
  }
  return [];
}
