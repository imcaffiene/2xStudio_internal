import "server-only";
import { desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { invoices, settings } from "@/db/schema";
import { today } from "./dates";
import { invoiceState, invoiceTotals, paymentRevenue, settled, stateLabel, type Buyer, type Seller } from "./invoice";

export const getSettings = cache(async () => {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  return row!;
});

const withAll = { items: true, payments: true, project: { with: { client: true } } } as const;

async function load(where?: ReturnType<typeof eq>) {
  const now = today();
  const rows = await db.query.invoices.findMany({ where, with: withAll, orderBy: [desc(invoices.issueDate), desc(invoices.id)] });
  return rows.map((inv) => {
    const totals = invoiceTotals(inv);
    const paid = settled(inv.payments);
    const balance = inv.status === "issued" ? totals.total - paid : 0;
    const state = invoiceState(inv, balance, now);
    return { ...inv, ...totals, paid, balance, state, stateText: stateLabel(state, inv.dueDate, now, paid > 0) };
  });
}
export type InvoiceRow = Awaited<ReturnType<typeof load>>[number];

export const listInvoices = cache(() => load());
export const getInvoice = cache(async (id: number) => (await load(eq(invoices.id, id)))[0]);
export const projectInvoices = (projectId: number) => load(eq(invoices.projectId, projectId));

/** Every payment received, newest first, with the rupee revenue it brought in. */
export async function listPayments() {
  return (await listInvoices())
    .filter((inv) => inv.status === "issued")
    .flatMap((inv) => inv.payments.map((p) => ({ ...p, invoice: inv, revenue: paymentRevenue(p, inv) })))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export const toSeller = (s: Awaited<ReturnType<typeof getSettings>>): Seller => ({
  businessName: s.businessName, email: s.email, address: s.address, state: s.state,
  gstin: s.gstin, pan: s.pan, sac: s.sac, paymentDetails: s.paymentDetails,
});
export const toBuyer = (c: Buyer): Buyer => ({
  name: c.name, contact: c.contact, email: c.email, address: c.address, state: c.state, country: c.country, gstin: c.gstin,
});
