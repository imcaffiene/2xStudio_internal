/** Today in India as YYYY-MM-DD, wherever the server runs. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export const isDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export function addDays(date: string, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export const formatDate = (date: string) =>
  date
    ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "";

/** Indian financial year (April to March), e.g. "2026-12-26" gives "26-27". */
export function financialYear(date: string) {
  const year = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
  return `${String(year).slice(2)}-${String(year + 1).slice(2)}`;
}

/** The twelve YYYY-MM months of a financial year, April first. */
export function fyMonths(fy: string) {
  const start = 2000 + Number(fy.slice(0, 2));
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((i + 3) % 12) + 1;
    return `${m < 4 ? start + 1 : start}-${String(m).padStart(2, "0")}`;
  });
}

export const monthName = (month: string, style: "short" | "long" = "short") =>
  new Date(`${month}-01`).toLocaleDateString("en-GB", {
    month: style, timeZone: "UTC", ...(style === "long" && { year: "numeric" }),
  });
