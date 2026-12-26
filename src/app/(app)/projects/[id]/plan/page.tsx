import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PlanForm, type PlanRow } from "@/components/plan-form";
import { PageHead } from "@/components/ui";
import { db } from "@/db";
import { phases, projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { projectInvoices } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { planLinks, PRESETS, splitValue } from "@/lib/phases";

export const metadata: Metadata = { title: "Payment plan" };

export default async function PlanPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ split?: string }>;
}) {
  await requireUser();
  const id = Number((await params).id) || 0;
  const project = await db.query.projects.findFirst({ where: eq(projects.id, id), with: { phases: { orderBy: [asc(phases.position)] } } });
  if (!project) notFound();
  if (!project.value) redirect(`/projects/${id}`);
  const live = (await projectInvoices(id)).filter((i) => i.status !== "cancelled");

  const { split } = await searchParams;
  const preset = PRESETS.find((p) => p.key === split);
  const amounts = preset ? splitValue(project.value, preset.phases.map(([, percent]) => percent)) : [];
  const rows: PlanRow[] = project.phases.length
    ? project.phases.map((p) => ({ id: p.id, name: p.name, amount: p.amount, dueDate: p.dueDate, invoiceId: live.find((i) => i.phaseId === p.id)?.id }))
    : preset
      ? preset.phases.map(([name], i) => ({ name, amount: amounts[i]!, dueDate: "" }))
      : [{ name: "Advance", amount: 0, dueDate: "" }];

  return (
    <div className="wrap page narrow">
      <PageHead title="Payment plan" sub={`${project.name}, ${formatMoney(project.value, project.currency)} before GST`} />
      {live.some((i) => !i.phaseId) && <p className="notice block-note">This project already has invoices. Match each one to its phase below, so it isn&rsquo;t billed again.</p>}
      <PlanForm
        project={{ id, value: project.value, currency: project.currency }} rows={rows} before={planLinks(live)}
        invoices={live.map((i) => ({ id: i.id, label: `${i.number ?? "Draft"}, ${formatMoney(i.subtotal, i.currency)}` }))}
      />
    </div>
  );
}
