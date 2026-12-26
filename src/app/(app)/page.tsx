import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { Empty, RevenueChart, StageTrack, StateTag } from "@/components/ui";
import { db } from "@/db";
import { phases, projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { listInvoices, listPayments } from "@/lib/data";
import { addDays, financialYear, formatDate, fyMonths, today } from "@/lib/dates";
import { formatMoney, formatTotals } from "@/lib/money";

export default async function Overview() {
  await requireUser();
  const now = today();
  const [active, invoices, payments] = await Promise.all([
    db.query.projects.findMany({ where: eq(projects.status, "active"), with: { client: true, phases: { orderBy: [asc(phases.position)] } } }),
    listInvoices(), listPayments(),
  ]);
  const months = fyMonths(financialYear(now)).map((month) => ({
    month, amount: payments.filter((p) => p.date.startsWith(month)).reduce((sum, p) => sum + p.revenue, 0),
  }));
  const earned = months.reduce((sum, m) => sum + m.amount, 0);
  const unpaid = invoices.filter((i) => i.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = unpaid.filter((i) => i.state === "overdue");
  const due = (rows: typeof unpaid) => formatTotals(rows.map((i) => ({ currency: i.currency, amount: i.balance })));
  const soon = addDays(now, 7);
  const toInvoice = active
    .flatMap((project) => project.phases.map((phase) => ({ ...phase, project })))
    .filter((p) => p.dueDate && p.dueDate <= soon && !invoices.some((i) => i.phaseId === p.id && i.status !== "cancelled"))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  // Projects without a deadline go last.
  active.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));

  return (
    <>
      <section className="hero grid-field">
        <div className="wrap">
          <div>
            <h1>{earned ? <>{formatMoney(earned)} earned since April</> : "Nothing earned since April yet"}</h1>
            <p>
              {unpaid.length ? <>{due(unpaid)} still to collect{overdue.length === unpaid.length ? ", all of it overdue" : overdue.length > 0 && <>, of which {due(overdue)} is overdue</>}.</> : "No unpaid invoices."}
            </p>
            <Link className="button lime" href="/invoices/new">Create invoice</Link>
          </div>
          <RevenueChart months={months} />
        </div>
      </section>

      <div className="wrap split">
        <section>
          <div className="section-head"><h2>Projects in progress</h2><Link href="/projects/new">New project</Link></div>
          {active.length ? (
            <ul className="list">
              {active.map((p) => (
                <li key={p.id}>
                  <div><Link className="row-link" href={`/projects/${p.id}`}>{p.name}</Link><small>{p.client.name}</small></div>
                  <StageTrack stage={p.stage} />
                  <span className={p.dueDate && p.dueDate < now ? "late" : "muted"}>{p.dueDate ? `Due ${formatDate(p.dueDate)}` : "No deadline"}</span>
                </li>
              ))}
            </ul>
          ) : <Empty href="/projects/new" action="Add a project">No projects are in progress. Add the ones you&rsquo;re working on now.</Empty>}
        </section>
        <section>
          {toInvoice.length > 0 && <div className="stacked">
            <div className="section-head"><h2>Time to invoice</h2></div>
            <ul className="list collect">
              {toInvoice.map((p) => (
                <li key={p.id}>
                  <div><Link className="row-link" href={`/invoices/new?project=${p.projectId}&phase=${p.id}`}>{p.name}</Link><small>{p.project.name}</small></div>
                  <div className="num"><b>{formatMoney(p.amount, p.project.currency)}</b><small>{formatDate(p.dueDate)}</small></div>
                </li>
              ))}
            </ul>
          </div>}
          <div className="section-head"><h2>To collect</h2><Link href="/invoices?show=unpaid">All unpaid</Link></div>
          {unpaid.length ? (
            <ul className="list collect">
              {unpaid.slice(0, 8).map((i) => (
                <li key={i.id}>
                  <div><Link className="row-link" href={`/invoices/${i.id}`}>{i.project.client.name}</Link><small>{i.number}</small></div>
                  <div className="num"><b>{formatMoney(i.balance, i.currency)}</b><StateTag state={i.state} text={i.stateText} /></div>
                </li>
              ))}
            </ul>
          ) : <Empty>Invoices you&rsquo;ve issued appear here until they&rsquo;re paid.</Empty>}
        </section>
      </div>
    </>
  );
}
