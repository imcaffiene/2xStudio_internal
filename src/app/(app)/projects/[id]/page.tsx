import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setStage } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { PaymentPlan } from "@/components/payment-plan";
import { Empty, InvoiceTable, PageHead } from "@/components/ui";
import { db } from "@/db";
import { phases, projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { STAGES, titleCase } from "@/lib/constants";
import { projectInvoices } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { paymentRevenue } from "@/lib/invoice";
import { formatMoney, formatTotals } from "@/lib/money";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const id = Number((await params).id) || 0;
  const project = await db.query.projects.findFirst({ where: eq(projects.id, id), with: { client: true, phases: { orderBy: [asc(phases.position)] } } });
  if (!project) notFound();
  const invoices = await projectInvoices(id);
  const issued = invoices.filter((i) => i.status === "issued");
  const billed = issued.filter((i) => i.currency === project.currency).reduce((sum, i) => sum + i.subtotal, 0);
  const received = issued.flatMap((i) => i.payments.map((p) => paymentRevenue(p, i))).reduce((a, b) => a + b, 0);
  const at = STAGES.indexOf(project.stage);

  return (
    <div className="wrap page">
      <PageHead title={project.name} sub={<><Link href={`/clients/${project.clientId}`}>{project.client.name}</Link>, {titleCase(project.status).toLowerCase()}</>}>
        <Link className="button quiet" href={`/projects/${id}/edit`}>Edit project</Link>
        <Link className="button" href={`/invoices/new?project=${id}`}>Create invoice</Link>
      </PageHead>

      {(project.status === "active" || project.status === "paused") && (
        <ActionForm action={setStage.bind(null, id)} className="stages">
          {STAGES.map((s, i) => (
            <button key={s} name="stage" value={s} className={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{titleCase(s)}</button>
          ))}
        </ActionForm>
      )}

      <dl className="facts">
        <div><dt>Project value</dt><dd>{project.value ? formatMoney(project.value, project.currency) : "Not set"}</dd></div>
        <div><dt>Left to invoice</dt><dd>{project.value ? formatMoney(Math.max(0, project.value - billed), project.currency) : "Not set"}</dd></div>
        <div><dt>Still to collect</dt><dd>{formatTotals(issued.map((i) => ({ currency: i.currency, amount: i.balance })))}</dd></div>
        <div><dt>Revenue received</dt><dd>{formatMoney(received)}</dd></div>
        <div><dt>Started</dt><dd>{formatDate(project.startDate) || "Not set"}</dd></div>
        <div><dt>Deadline</dt><dd>{formatDate(project.dueDate) || "Not set"}</dd></div>
      </dl>

      <PaymentPlan project={project} phases={project.phases} invoices={invoices} />

      <section className="block">
        <h2>Invoices</h2>
        {invoices.length ? <InvoiceTable rows={invoices} showProject={false} /> : <Empty>No invoices for this project yet.</Empty>}
      </section>
      {project.notes && <section className="block"><h2>Notes</h2><p className="prose">{project.notes}</p></section>}
    </div>
  );
}
