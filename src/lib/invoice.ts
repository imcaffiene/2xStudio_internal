import { daysBetween } from "./dates";

export type Seller = {
  businessName: string; email: string; address: string; state: string;
  gstin: string; pan: string; sac: string; paymentDetails: string;
};
export type Buyer = {
  name: string; contact: string; email: string; address: string; state: string; country: string; gstin: string;
};
export type TaxMode = "none" | "cgst_sgst" | "igst";
type Item = { qtyHundredths: number; rate: number };
type Payment = { amount: number; tds: number; amountInr: number };

export const lineAmount = (i: Item) => Math.round((i.qtyHundredths * i.rate) / 100);

export function invoiceTotals(inv: { items: Item[]; taxMode: TaxMode; taxRate: number }) {
  const subtotal = inv.items.reduce((sum, i) => sum + lineAmount(i), 0);
  const taxes =
    inv.taxMode === "igst"
      ? [{ label: `IGST ${inv.taxRate}%`, amount: Math.round((subtotal * inv.taxRate) / 100) }]
      : inv.taxMode === "cgst_sgst"
        ? ["CGST", "SGST"].map((t) => ({
            label: `${t} ${inv.taxRate / 2}%`, amount: Math.round((subtotal * inv.taxRate) / 200),
          }))
        : [];
  return { subtotal, taxes, total: taxes.reduce((sum, t) => sum + t.amount, subtotal) };
}

/** TDS counts as settled: the client paid it to the government on your behalf. */
export const settled = (payments: Payment[]) => payments.reduce((sum, p) => sum + p.amount + p.tds, 0);

/** Rupee revenue from one payment. The GST share is left out, because it is owed to the government. */
export const paymentRevenue = (p: Payment, t: { subtotal: number; total: number }) =>
  t.total ? Math.round(((p.amountInr + p.tds) * t.subtotal) / t.total) : 0;

export type InvoiceState = "draft" | "cancelled" | "paid" | "overdue" | "awaiting";

export function invoiceState(
  inv: { status: "draft" | "issued" | "cancelled"; dueDate: string }, balance: number, today: string,
): InvoiceState {
  if (inv.status !== "issued") return inv.status;
  if (balance <= 0) return "paid";
  return inv.dueDate < today ? "overdue" : "awaiting";
}

export function stateLabel(state: InvoiceState, dueDate: string, today: string, partPaid = false) {
  const days = Math.abs(daysBetween(today, dueDate));
  const plural = `${days} day${days === 1 ? "" : "s"}`;
  switch (state) {
    case "draft": return "Draft";
    case "cancelled": return "Cancelled";
    case "paid": return "Paid";
    case "overdue": return `${plural} overdue`;
    default: return `${partPaid ? "Part paid, due" : "Due"} ${days ? `in ${plural}` : "today"}`;
  }
}

/** Which GST applies by default, from the two parties' details. Editable on the invoice. */
export function suggestTaxMode(seller: { gstin: string; state: string }, buyer: { state: string; country: string }): TaxMode {
  if (!seller.gstin || buyer.country !== "India") return "none";
  return buyer.state && buyer.state !== seller.state ? "igst" : "cgst_sgst";
}
