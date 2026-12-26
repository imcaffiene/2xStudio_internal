import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, RevenueChart } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listPayments } from "@/lib/data";
import { financialYear, formatDate, fyMonths, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Revenue" };

type Payment = Awaited<ReturnType<typeof listPayments>>[number];

function Breakdown({ title, rows, name }: { title: string; rows: Payment[]; name: (p: Payment) => { id: number; name: string; href: string } }) {
  const groups = new Map<number, { name: string; href: string; amount: number }>();
  for (const p of rows) {
    const { id, ...rest } = name(p);
    groups.set(id, { ...rest, amount: (groups.get(id)?.amount ?? 0) + p.revenue });
  }
  const total = rows.reduce((sum, p) => sum + p.revenue, 0);
  return (
    <section>
      <h2>{title}</h2>
      <table>
        <tbody>
          {[...groups].sort((a, b) => b[1].amount - a[1].amount).map(([id, g]) => (
            <tr key={id}><td><Link className="row-link" href={g.href}>{g.name}</Link></td><td className="num muted">{total ? Math.round((g.amount / total) * 100) : 0}%</td><td className="num">{formatMoney(g.amount)}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requireUser();
  const all = await listPayments();
  const current = financialYear(today());
  const years = [...new Set([current, ...all.map((p) => financialYear(p.date))])].sort().reverse();
  const { year } = await searchParams;
  const fy = year && years.includes(year) ? year : current;
  const rows = all.filter((p) => financialYear(p.date) === fy);
  const months = fyMonths(fy).map((month) => ({ month, amount: rows.filter((p) => p.date.startsWith(month)).reduce((sum, p) => sum + p.revenue, 0) }));
  const total = rows.reduce((sum, p) => sum + p.revenue, 0);

  return (
    <div className="wrap page">
      <PageHead title={`${formatMoney(total)} in 20${fy}`} sub="Counted when payment arrives, in rupees. Includes TDS, leaves out GST.">
        {rows.length > 0 && <a className="button quiet" href={`/revenue/export?year=${fy}`} download>Download CSV</a>}
      </PageHead>
      {years.length > 1 && <nav className="filters" aria-label="Financial year">{years.map((y) => <Link key={y} href={`/revenue?year=${y}`} aria-current={y === fy ? "page" : undefined}>20{y}</Link>)}</nav>}
      {rows.length ? <>
        <div className="chart-panel grid-field"><RevenueChart months={months} /></div>
        <div className="split even">
          <Breakdown title="By client" rows={rows} name={(p) => ({ id: p.invoice.project.clientId, name: p.invoice.project.client.name, href: `/clients/${p.invoice.project.clientId}` })} />
          <Breakdown title="By project" rows={rows} name={(p) => ({ id: p.invoice.projectId, name: p.invoice.project.name, href: `/projects/${p.invoice.projectId}` })} />
        </div>
        <section className="block">
          <h2>Payments received</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Date</th><th>Client</th><th>Invoice</th><th className="num">Paid</th><th className="num">TDS</th><th className="num">Revenue</th></tr></thead>
              <tbody>{rows.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.date)}</td><td>{p.invoice.project.client.name}</td>
                  <td><Link className="row-link" href={`/invoices/${p.invoiceId}`}>{p.invoice.number}</Link></td>
                  <td className="num">{formatMoney(p.amount, p.invoice.currency)}</td><td className="num">{p.tds ? formatMoney(p.tds) : ""}</td><td className="num">{formatMoney(p.revenue)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </> : <Empty>No payments in this financial year yet. Record one from an issued invoice and it shows up here.</Empty>}
    </div>
  );
}
