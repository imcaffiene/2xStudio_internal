import { asc, desc, eq, notInArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceForm } from "@/components/invoice-form";
import { Empty, PageHead } from "@/components/ui";
import { db } from "@/db";
import { phases, projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getSettings, projectInvoices } from "@/lib/data";
import { addDays, formatDate, today } from "@/lib/dates";
import { suggestTaxMode } from "@/lib/invoice";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoice({ searchParams }: { searchParams: Promise<{ project?: string; phase?: string }> }) {
  await requireUser();
  const query = await searchParams;
  const id = Number(query.project) || 0;
  const project = id ? await db.query.projects.findFirst({ where: eq(projects.id, id), with: { client: true, phases: { orderBy: [asc(phases.position)] } } }) : undefined;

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
  const plan = project.phases;
  const open = plan.filter((p) => !existing.some((i) => i.phaseId === p.id && i.status !== "cancelled"));
  const phase = open.find((p) => p.id === Number(query.phase));
  if (open.length && !phase && query.phase !== "none") {
    return (
      <div className="wrap page narrow">
        <PageHead title="Which phase is this for?" sub={`${project.name}, for ${project.client.name}`} />
        <ul className="list">
          {open.map((p) => (
            <li key={p.id}>
              <div><Link className="row-link" href={`/invoices/new?project=${id}&phase=${p.id}`}>{p.name}</Link>{p.dueDate && <small>Expected {formatDate(p.dueDate)}</small>}</div>
              <span>{formatMoney(p.amount, project.currency)}</span>
            </li>
          ))}
          <li><Link className="row-link" href={`/invoices/new?project=${id}&phase=none`}>Something outside the plan</Link></li>
        </ul>
      </div>
    );
  }

  // Drafts count too, so a second draft doesn't bill the same amount again.
  const billed = existing.filter((i) => i.status !== "cancelled" && i.currency === project.currency).reduce((sum, i) => sum + i.subtotal, 0);
  const issueDate = today();
  return (
    <div className="wrap page narrow">
      <PageHead title="New invoice" sub={`${project.name}, for ${project.client.name}`} />
      <InvoiceForm draft={{
        projectId: id, phaseId: phase?.id, currency: project.currency, issueDate, dueDate: addDays(issueDate, s.paymentTermsDays),
        taxMode: suggestTaxMode(s, project.client), taxRate: 18, notes: s.invoiceNotes,
        items: [phase
          ? { description: `${project.name}: ${phase.name} (payment ${plan.indexOf(phase) + 1} of ${plan.length})`, qtyHundredths: 100, rate: phase.amount }
          // Work outside the plan has no known price, so leave the rate for them to fill in.
          : { description: plan.length ? "" : project.name, qtyHundredths: 100, rate: plan.length ? 0 : Math.max(0, project.value - billed) }],
      }} />
    </div>
  );
}
