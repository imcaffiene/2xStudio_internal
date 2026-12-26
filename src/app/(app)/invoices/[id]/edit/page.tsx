import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InvoiceForm } from "@/components/invoice-form";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getInvoice } from "@/lib/data";

export const metadata: Metadata = { title: "Edit draft invoice" };

export default async function EditInvoice({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const inv = await getInvoice(Number((await params).id) || 0);
  if (!inv) notFound();
  if (inv.status !== "draft") redirect(`/invoices/${inv.id}`);
  const { projectId, currency, issueDate, dueDate, taxMode, taxRate, notes, items } = inv;
  return (
    <div className="wrap page narrow">
      <PageHead title="Edit draft invoice" sub={`${inv.project.name}, for ${inv.project.client.name}`} />
      <InvoiceForm id={inv.id} draft={{ projectId, currency, issueDate, dueDate, taxMode, taxRate, notes, items }} />
    </div>
  );
}
