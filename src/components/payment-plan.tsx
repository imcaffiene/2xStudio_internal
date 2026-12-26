import Link from "next/link";
import type { phases as phasesTable } from "@/db/schema";
import type { InvoiceRow } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PRESETS } from "@/lib/phases";
import { Empty, StateTag } from "./ui";

export function PaymentPlan({ project, phases, invoices }: {
  project: { id: number; value: number; currency: string };
  phases: (typeof phasesTable.$inferSelect)[];
  invoices: InvoiceRow[];
}) {
  const edit = `/projects/${project.id}/plan`;
  if (!phases.length) {
    return (
      <section className="block">
        <h2>Payment plan</h2>
        {project.value ? (
          <div className="empty">
            <p>Is the client paying in phases? Pick a split to start from. You can change every phase.</p>
            <div className="actions">
              {PRESETS.map((p) => <Link key={p.key} className="button quiet" href={`${edit}?split=${p.key}`}>{p.label}</Link>)}
              <Link className="button quiet" href={edit}>Custom</Link>
            </div>
          </div>
        ) : <Empty href={`/projects/${project.id}/edit`} action="Set project value">To split the payment into phases, set the project value first.</Empty>}
      </section>
    );
  }

  const now = today();
  const money = (n: number) => formatMoney(n, project.currency);
  const gap = project.value - phases.reduce((sum, p) => sum + p.amount, 0);
  return (
    <section className="block">
      <div className="section-head"><h2>Payment plan</h2><Link href={edit}>Edit plan</Link></div>
      <div className="scroll">
        <table>
          <thead><tr><th>Phase</th><th className="wide-only">Expected</th><th>Status</th><th className="num">Amount</th><th className="num">Invoice</th></tr></thead>
          <tbody>
            {phases.map((p) => {
              const inv = invoices.find((i) => i.phaseId === p.id && i.status !== "cancelled");
              const due = !inv && p.dueDate !== "" && p.dueDate <= now;
              return (
                <tr key={p.id}>
                  <td><b>{p.name}</b>{project.value > 0 && <small>{Math.round((p.amount / project.value) * 1000) / 10}%</small>}</td>
                  <td className="wide-only">{formatDate(p.dueDate)}</td>
                  <td>{inv ? <StateTag state={inv.state} text={inv.stateText} /> : due ? <span className="late">Time to invoice</span> : <span className="muted">Not invoiced</span>}</td>
                  <td className="num">
                    {money(p.amount)}
                    {inv && (inv.subtotal !== p.amount || inv.currency !== project.currency) && <small>Invoiced {formatMoney(inv.subtotal, inv.currency)}</small>}
                  </td>
                  <td className="num">{inv
                    ? <Link className="row-link" href={`/invoices/${inv.id}`}>{inv.number ?? "Draft"}</Link>
                    : <Link href={`/invoices/new?project=${project.id}&phase=${p.id}`}>Create invoice</Link>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {gap !== 0 && <p className="plan-note muted">{gap > 0 ? `${money(gap)} of the project value isn't in the plan yet.` : `The plan is ${money(-gap)} more than the project value.`}</p>}
    </section>
  );
}
