import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, StageTrack } from "@/components/ui";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { listInvoices } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney, formatTotals } from "@/lib/money";

export const metadata: Metadata = { title: "Projects" };

const GROUPS = [["active", "In progress"], ["lead", "Leads"], ["paused", "Paused"], ["completed", "Completed"], ["lost", "Lost"]] as const;

export default async function ProjectsPage() {
  await requireUser();
  const [rows, invoices] = await Promise.all([
    db.query.projects.findMany({ with: { client: true }, orderBy: [desc(projects.id)] }), listInvoices(),
  ]);
  const now = today();
  const invoiced = (id: number) => invoices.filter((i) => i.projectId === id && i.status === "issued").map((i) => ({ currency: i.currency, amount: i.subtotal }));

  return (
    <div className="wrap page">
      <PageHead title="Projects"><Link className="button" href="/projects/new">New project</Link></PageHead>
      {!rows.length && <Empty href="/projects/new" action="Add a project">Add your first project to track its stage and invoice for it.</Empty>}
      {GROUPS.map(([status, label]) => {
        const group = rows.filter((p) => p.status === status);
        return group.length > 0 && (
          <section key={status} className="block">
            <h2>{label}</h2>
            <div className="scroll">
              <table className="fixed">
                <thead><tr><th>Project</th><th>Stage</th><th>Deadline</th><th className="num">Value</th><th className="num">Invoiced</th></tr></thead>
                <tbody>
                  {group.map((p) => (
                    <tr key={p.id}>
                      <td><Link className="row-link" href={`/projects/${p.id}`}>{p.name}</Link><small>{p.client.name}</small></td>
                      <td>{(status === "active" || status === "paused") && <StageTrack stage={p.stage} />}</td>
                      <td className={status === "active" && p.dueDate && p.dueDate < now ? "late" : ""}>{formatDate(p.dueDate)}</td>
                      <td className="num">{p.value ? formatMoney(p.value, p.currency) : ""}</td>
                      <td className="num">{formatTotals(invoiced(p.id))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
