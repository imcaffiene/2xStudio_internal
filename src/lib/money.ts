export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "AED", "SGD"] as const;

export function formatMoney(minor: number, currency = "INR") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency", currency, minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(minor / 100);
}

/** Two fixed decimals, for invoice columns where the digits must line up. */
export const formatExact = (minor: number, currency: string) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency }).format(minor / 100);

/** Short rupee form for chart axes: ₹50K, ₹1.5L, ₹2Cr. */
export function formatCompactInr(minor: number) {
  const r = minor / 100;
  const n = (v: number) => String(Math.round(v * 10) / 10);
  if (r >= 1e7) return `₹${n(r / 1e7)}Cr`;
  if (r >= 1e5) return `₹${n(r / 1e5)}L`;
  if (r >= 1e3) return `₹${n(r / 1e3)}K`;
  return `₹${n(r)}`;
}

/** Parses "1,20,000.50" to integer hundredths without floating point. Null when it isn't a valid amount. */
export function parseHundredths(input: string): number | null {
  const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(input.replace(/[,\s]/g, ""));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

export const toInput = (hundredths: number) =>
  hundredths % 100 ? (hundredths / 100).toFixed(2) : String(hundredths / 100);

/** Adds amounts per currency. Different currencies are never summed together. */
export function sumByCurrency(rows: { currency: string; amount: number }[]) {
  const totals = new Map<string, number>();
  for (const r of rows) if (r.amount) totals.set(r.currency, (totals.get(r.currency) ?? 0) + r.amount);
  return [...totals].map(([currency, amount]) => ({ currency, amount }));
}

export const formatTotals = (rows: { currency: string; amount: number }[]) =>
  sumByCurrency(rows).map((t) => formatMoney(t.amount, t.currency)).join(" + ") || formatMoney(0);
