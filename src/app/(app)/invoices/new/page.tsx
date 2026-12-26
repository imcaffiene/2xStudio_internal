import { desc, eq, notInArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceForm } from "@/components/invoice-form";
import { Empty, PageHead } from "@/components/ui";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getSettings, projectInvoices } from "@/lib/data";
import { addDays, today } from "@/lib/dates";
import { suggestTaxMode } from "@/lib/invoice";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoice({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  await requireUser();
  const id = Number((await searchParams).project) || 0;
  const project = id ? await db.query.projects.findFirst({ where: eq(projects.id, id), with: { client: true } }) : undefined;

  if (!project) {
    const open = await db.query.projects.findMany({ where: notInArray(projects.status, ["lost"]), with: { client: true }, orderBy: [desc(projects.id)] });
    return (
      <div className="wrap page narrow">
        <PageHead title="Which project is this for?" />
        {open.length ? (
          <ul className="list">{open.map((p) => <li key={p.id}><Link className="row-link" href={`/invoices/new?project=${p.id}`}>{p.name}</Link><span className="muted">{p.client.name}</span></li>)}</ul>
        ) : <Empty href="/projects/new" action="Add a project">Invoices belong to a project. Add one first.</Empty>}
      </div>
    );
  }

  const [s, existing] = await Promise.all([getSettings(), projectInvoices(id)]);
  // Drafts count too, so a second draft doesn't bill the same amount again.
  const billed = existing.filter((i) => i.status !== "cancelled" && i.currency === project.currency).reduce((sum, i) => sum + i.subtotal, 0);
  const issueDate = today();
  return (
    <div className="wrap page narrow">
      <PageHead title="New invoice" sub={`${project.name}, for ${project.client.name}`} />
      <InvoiceForm draft={{
        projectId: id, currency: project.currency, issueDate, dueDate: addDays(issueDate, s.paymentTermsDays),
        taxMode: suggestTaxMode(s, project.client), taxRate: 18, notes: s.invoiceNotes,
        items: [{ description: project.name, qtyHundredths: 100, rate: Math.max(0, project.value - billed) }],
      }} />
    </div>
  );
}
