import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { listInvoices } from "@/lib/data";
import { formatTotals } from "@/lib/money";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  await requireUser();
  const [rows, invoices] = await Promise.all([
    db.query.clients.findMany({ with: { projects: true }, orderBy: [asc(clients.name)] }), listInvoices(),
  ]);
  return (
    <div className="wrap page">
      <PageHead title="Clients"><Link className="button" href="/clients/new">Add client</Link></PageHead>
      {rows.length ? (
        <div className="scroll">
          <table>
            <thead><tr><th>Client</th><th>Contact</th><th className="num">Projects</th><th className="num">Still due</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link className="row-link" href={`/clients/${c.id}`}>{c.name}</Link></td>
                  <td>{c.contact || c.email}{c.contact && c.email && <small>{c.email}</small>}</td>
                  <td className="num">{c.projects.length}</td>
                  <td className="num">{formatTotals(invoices.filter((i) => i.project.clientId === c.id).map((i) => ({ currency: i.currency, amount: i.balance })))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty href="/clients/new" action="Add client">Add a client here, or while creating a project.</Empty>}
    </div>
  );
}
