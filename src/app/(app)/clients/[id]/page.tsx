import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteClient } from "@/app/actions";
import { ClientForm } from "@/components/client-form";
import { ActionButton } from "@/components/form";
import { PageHead } from "@/components/ui";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { titleCase } from "@/lib/constants";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const client = await db.query.clients.findFirst({ where: eq(clients.id, Number((await params).id) || 0), with: { projects: true } });
  if (!client) notFound();
  return (
    <div className="wrap page narrow">
      <PageHead title={client.name}><Link className="button" href={`/projects/new?client=${client.id}`}>New project</Link></PageHead>
      {client.projects.length > 0 && (
        <ul className="list block">
          {client.projects.map((p) => <li key={p.id}><Link className="row-link" href={`/projects/${p.id}`}>{p.name}</Link><span className="muted">{titleCase(p.status)}</span></li>)}
        </ul>
      )}
      <h2>Billing details</h2>
      <p className="muted lead">Changes apply to drafts and new invoices. Issued invoices keep the details they were sent with.</p>
      <ClientForm client={client} />
      {!client.projects.length && <div className="danger"><ActionButton action={deleteClient.bind(null, client.id)} confirm={`Delete ${client.name}? This can't be undone.`} className="text-button red">Delete client</ActionButton></div>}
    </div>
  );
}
