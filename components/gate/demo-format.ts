const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const money = (n: number | null) =>
  n === null ? "—" : usd.format(n === 0 ? 0 : n / 100);
export const color = (n: number | null) =>
  !n ? "" : n > 0 ? "text-bull" : "text-bear";
export const time = (t: number) => new Date(t).toLocaleTimeString("en-GB");
