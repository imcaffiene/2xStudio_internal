import { requireUser } from "@/lib/auth";
import { listPayments } from "@/lib/data";
import { financialYear, today } from "@/lib/dates";

/** Quotes a CSV cell, and stops spreadsheets from running text that starts like a formula. */
const cell = (v: string | number) => {
  const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return `"${s.replaceAll('"', '""')}"`;
};

export async function GET(request: Request) {
  await requireUser();
  const year = new URL(request.url).searchParams.get("year") ?? "";
  const fy = /^\d{2}-\d{2}$/.test(year) ? year : financialYear(today());
  const rupees = (n: number) => (n / 100).toFixed(2);
  const rows = (await listPayments()).filter((p) => financialYear(p.date) === fy).reverse().map((p) => [
    p.date, p.invoice.number ?? "", p.invoice.buyer?.name ?? "", p.invoice.buyer?.gstin ?? "", p.invoice.project.name,
    p.invoice.currency, rupees(p.amount), rupees(p.amountInr), rupees(p.tds), rupees(p.amountInr + p.tds - p.revenue), rupees(p.revenue), p.note,
  ]);
  const head = ["Date", "Invoice", "Client", "Client GSTIN", "Project", "Currency", "Amount paid", "Received (INR)", "TDS (INR)", "GST share (INR)", "Revenue (INR)", "Note"];
  // The byte order mark makes Excel read the file as UTF-8.
  return new Response("\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="2xstudio-revenue-20${fy}.csv"` },
  });
}
