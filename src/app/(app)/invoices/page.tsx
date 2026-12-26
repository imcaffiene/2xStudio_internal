import type { Metadata } from "next";
import Link from "next/link";
import { Empty, InvoiceTable, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listInvoices, type InvoiceRow } from "@/lib/data";

export const metadata: Metadata = { title: "Invoices" };

const FILTERS: [string, string, (i: InvoiceRow) => boolean][] = [
  ["", "All", () => true], ["unpaid", "Unpaid", (i) => i.balance > 0], ["overdue", "Overdue", (i) => i.state === "overdue"],
  ["draft", "Drafts", (i) => i.state === "draft"], ["paid", "Paid", (i) => i.state === "paid"],
];

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireUser();
  const { show = "" } = await searchParams;
  const all = await listInvoices();
  const current = FILTERS.find(([key]) => key === show) ?? FILTERS[0]!;
  const rows = all.filter(current[2]);
  return (
    <div className="wrap page">
      <PageHead title="Invoices"><Link className="button" href="/invoices/new">Create invoice</Link></PageHead>
      {all.length ? <>
        <nav className="filters" aria-label="Filter invoices">
          {FILTERS.map(([key, label, test]) => (
            <Link key={key} href={key ? `/invoices?show=${key}` : "/invoices"} aria-current={key === current[0] ? "page" : undefined}>{label} <span>{all.filter(test).length}</span></Link>
          ))}
        </nav>
        {rows.length ? <InvoiceTable rows={rows} /> : <Empty>No invoices match this filter.</Empty>}
      </> : <Empty href="/invoices/new" action="Create invoice">Create an invoice from any project. It stays a draft until you issue it.</Empty>}
    </div>
  );
}
