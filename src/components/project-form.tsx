"use client";
import { useState } from "react";
import { saveProject } from "@/app/actions";
import { STAGES, STATUSES, titleCase } from "@/lib/constants";
import { CURRENCIES, toInput } from "@/lib/money";
import { ActionForm } from "./form";
import { Field } from "./ui";

type Project = {
  id: number; clientId: number; name: string; status: string; stage: string; currency: string;
  value: number; startDate: string; dueDate: string; notes: string;
};

export function ProjectForm({ clients, project, clientId }: {
  clients: { id: number; name: string }[]; project?: Project; clientId?: number;
}) {
  const [client, setClient] = useState(String(project?.clientId ?? clientId ?? (clients.length ? "" : "new")));
  return (
    <ActionForm action={saveProject.bind(null, project?.id ?? null)} submit={project ? "Save project" : "Create project"} className="form">
      <Field label="Project name" wide><input name="name" defaultValue={project?.name} required autoFocus={!project} /></Field>
      <Field label="Client" wide={client !== "new"}>
        <select name="clientId" value={client} onChange={(e) => setClient(e.target.value)} required>
          <option value="" disabled>Choose a client</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="new">New client</option>
        </select>
      </Field>
      {client === "new" && <>
        <Field label="New client's name"><input name="clientName" required /></Field>
        <Field label="Client email" hint="You can add their address and GSTIN later, under Clients." wide><input name="clientEmail" type="email" /></Field>
      </>}
      <Field label="Status"><select name="status" defaultValue={project?.status ?? "active"}>{STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
      <Field label="Stage"><select name="stage" defaultValue={project?.stage ?? "discovery"}>{STAGES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
      <Field label="Project value" hint="The quoted price, before GST."><input name="value" inputMode="decimal" defaultValue={project?.value ? toInput(project.value) : ""} /></Field>
      <Field label="Currency"><select name="currency" defaultValue={project?.currency ?? "INR"}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Start date"><input type="date" name="startDate" defaultValue={project?.startDate} /></Field>
      <Field label="Deadline"><input type="date" name="dueDate" defaultValue={project?.dueDate} /></Field>
      <Field label="Notes" hint="Scope, links, anything you both need to remember." wide><textarea name="notes" rows={5} defaultValue={project?.notes} /></Field>
    </ActionForm>
  );
}
