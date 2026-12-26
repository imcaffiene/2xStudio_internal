import Link from "next/link";
import type { ReactNode } from "react";
import { STAGES, titleCase } from "@/lib/constants";
import type { InvoiceRow } from "@/lib/data";
import { formatDate, monthName } from "@/lib/dates";
import type { InvoiceState } from "@/lib/invoice";
import { formatCompactInr, formatMoney } from "@/lib/money";

export const Wordmark = () => <span className="wordmark"><b aria-hidden="true">2×</b><span className="sr">2x</span>Studio</span>;

export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? "field wide" : "field"}>
      <span>{label}</span>{children}{hint && <small>{hint}</small>}
    </label>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export const Empty = ({ children, href, action }: { children: ReactNode; href?: string; action?: string }) => (
  <div className="empty"><p>{children}</p>{href && <Link className="button" href={href}>{action}</Link>}</div>
);

export const StateTag = ({ state, text }: { state: InvoiceState; text: string }) => <span className={`tag ${state}`}>{text}</span>;

export function StageTrack({ stage }: { stage: (typeof STAGES)[number] }) {
  const at = STAGES.indexOf(stage);
  return (
    <span className="track">
      <span className="track-bars" aria-hidden="true">{STAGES.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</span>
      <span>{titleCase(stage)}</span>
    </span>
  );
}

export function InvoiceTable({ rows, showProject = true }: { rows: InvoiceRow[]; showProject?: boolean }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>Invoice</th>{showProject && <th>Project</th>}<th>Date</th><th>Status</th><th className="num">Total</th><th className="num">Still due</th></tr></thead>
        <tbody>
          {rows.map((inv) => (
            <tr key={inv.id}>
              <td><Link className="row-link" href={`/invoices/${inv.id}`}>{inv.number ?? "Draft"}</Link></td>
              {showProject && <td>{inv.project.name}<small>{inv.project.client.name}</small></td>}
              <td>{formatDate(inv.issueDate)}</td>
              <td><StateTag state={inv.state} text={inv.stateText} /></td>
              <td className="num">{formatMoney(inv.total, inv.currency)}</td>
              <td className="num">{inv.balance ? formatMoney(inv.balance, inv.currency) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Rounds up to a tidy axis maximum: 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((m) => m >= value)!;
}

export function RevenueChart({ months }: { months: { month: string; amount: number }[] }) {
  const peak = Math.max(...months.map((m) => m.amount));
  const top = peak > 0 ? niceMax(peak) : 0;
  return (
    <div className="chart" role="group" aria-label="Revenue by month">
      {top > 0 && [1, 0.5].map((f) => (
        <div key={f} className="gridline" style={{ bottom: `calc((100% - 24px) * ${f} + 24px)` }}><span>{formatCompactInr(top * f)}</span></div>
      ))}
      {months.map(({ month, amount }) => (
        <div key={month} className="col" tabIndex={0} aria-label={`${monthName(month, "long")}: ${formatMoney(amount)}`}>
          <div className="plot">
            <div className="bar" style={{ height: top ? `${Math.max(0, amount / top) * 100}%` : 0 }}>
              <div className="tip" aria-hidden="true"><b>{formatMoney(amount)}</b>{monthName(month, "long")}</div>
            </div>
          </div>
          <span className="tick" aria-hidden="true">{monthName(month)}</span>
        </div>
      ))}
    </div>
  );
}
