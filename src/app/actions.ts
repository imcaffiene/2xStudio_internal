"use server";
import { and, count, eq, inArray, max, ne, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { clients, invoiceItems, invoices, payments, phases, projects, settings } from "@/db/schema";
import { requireUser, signIn, signOut } from "@/lib/auth";
import { STAGES, STATUSES } from "@/lib/constants";
import { getInvoice, getSettings, toBuyer, toSeller } from "@/lib/data";
import { financialYear, isDate, today } from "@/lib/dates";
import { formatMoney, CURRENCIES, parseHundredths } from "@/lib/money";
import { planLinks } from "@/lib/phases";

export type FormState = { error: string } | { ok: string } | null;

const text = (max = 200) => z.string().trim().max(max, `Keep this under ${max} characters.`).default("");
const required = (message: string) => z.string({ error: message }).trim().min(1, message).max(200, "Keep names under 200 characters.");
const date = (label: string) => z.string().refine(isDate, `Enter a valid ${label}.`);
const optionalDate = (label: string) => z.string().default("").refine((s) => !s || isDate(s), `Enter a valid ${label}.`);
const money = (label: string) => z.string().default("").transform((s, ctx) => {
  const n = s.trim() ? parseHundredths(s) : 0;
  if (n === null) ctx.addIssue({ code: "custom", message: `Enter ${label} as a number, like 45000 or 45000.50.` });
  return n ?? 0;
});
const gstin = z.string().trim().toUpperCase().default("")
  .refine((s) => !s || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(s), "That GSTIN isn't valid. It should be 15 characters, like 10ABCDE1234F1Z5.");
const email = z.string().trim().max(200).default("").refine((s) => !s || z.email().safeParse(s).success, "Enter a valid email address.");
const rowId = z.coerce.number().int().positive();

function parse<T extends z.ZodType>(schema: T, fd: FormData): { data: z.output<T>; error?: never } | { error: string; data?: never } {
  const result = schema.safeParse(Object.fromEntries(fd));
  return result.success ? { data: result.data } : { error: result.error.issues[0]?.message ?? "Check the form and try again." };
}
const refresh = () => revalidatePath("/", "layout");

// Sign in

export async function signInAction(_: FormState, fd: FormData): Promise<FormState> {
  const error = await signIn(String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200), String(fd.get("password") ?? "").slice(0, 500));
  if (error) return { error };
  redirect("/");
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}

// Clients

const clientSchema = z.object({
  name: required("Enter the client's name."), contact: text(), email, phone: text(50),
  address: text(500), state: text(), country: text().transform((s) => s || "India"), gstin,
});

export async function saveClient(id: number | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const { data, error } = parse(clientSchema, fd);
  if (error !== undefined) return { error };
  if (id) await db.update(clients).set(data).where(eq(clients.id, id));
  else await db.insert(clients).values(data);
  refresh();
  if (id) return { ok: "Client saved." };
  redirect("/clients");
}

export async function deleteClient(id: number): Promise<FormState> {
  await requireUser();
  const [used] = await db.select({ n: count() }).from(projects).where(eq(projects.clientId, id));
  if (used?.n) return { error: "This client has projects, so it can't be deleted." };
  await db.delete(clients).where(eq(clients.id, id));
  refresh();
  redirect("/clients");
}

// Projects

const projectSchema = z.object({
  name: required("Enter a project name."),
  clientId: z.string().min(1, "Choose a client."),
  clientName: text(), clientEmail: email,
  status: z.enum(STATUSES), stage: z.enum(STAGES), currency: z.enum(CURRENCIES),
  value: money("the project value"),
  startDate: optionalDate("start date"), dueDate: optionalDate("deadline"), notes: text(5000),
}).refine((p) => p.clientId !== "new" || p.clientName, "Enter the new client's name.")
  .refine((p) => !p.startDate || !p.dueDate || p.dueDate >= p.startDate, "The deadline is before the start date.");

export async function saveProject(id: number | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const { data, error } = parse(projectSchema, fd);
  if (error !== undefined) return { error };
  const { clientId: chosen, clientName, clientEmail, ...project } = data;

  const savedId = await db.transaction(async (tx) => {
    const clientId = chosen === "new"
      ? (await tx.insert(clients).values({ name: clientName, email: clientEmail }).returning({ id: clients.id }))[0]!.id
      : rowId.parse(chosen);
    if (id) {
      await tx.update(projects).set({ ...project, clientId }).where(eq(projects.id, id));
      return id;
    }
    return (await tx.insert(projects).values({ ...project, clientId }).returning({ id: projects.id }))[0]!.id;
  });
  refresh();
  redirect(`/projects/${savedId}`);
}

export async function setStage(id: number, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const stage = z.enum(STAGES).safeParse(fd.get("stage"));
  if (!stage.success) return { error: "Choose a stage." };
  await db.update(projects).set({ stage: stage.data }).where(eq(projects.id, id));
  refresh();
  return null;
}

export async function deleteProject(id: number): Promise<FormState> {
  await requireUser();
  const [used] = await db.select({ n: count() }).from(invoices).where(eq(invoices.projectId, id));
  if (used?.n) return { error: "This project has invoices, so it can't be deleted. Mark it completed or lost instead." };
  await db.delete(projects).where(eq(projects.id, id));
  refresh();
  redirect("/projects");
}

// Payment plan

export async function savePlan(projectId: number, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const [ids, names, amounts, dates, links] = ["phaseId", "name", "amount", "dueDate", "invoiceId"].map((k) => fd.getAll(k).map(String));
  const rows: { id: number; name: string; amount: number; dueDate: string; invoiceId: number }[] = [];
  for (const [i, raw] of names!.entries()) {
    const name = raw.trim().slice(0, 100);
    const amount = parseHundredths(amounts![i] ?? "");
    const dueDate = dates![i] ?? "";
    if (!name) return { error: `Name phase ${i + 1}, or remove it.` };
    if (!amount) return { error: `Enter an amount for "${name}".` };
    if (dueDate && !isDate(dueDate)) return { error: `Enter a valid date for "${name}".` };
    rows.push({ id: Number(ids![i]) || 0, name, amount, dueDate, invoiceId: Number(links![i]) || 0 });
  }
  const linked = rows.map((r) => r.invoiceId).filter(Boolean);
  if (new Set(linked).size < linked.length) return { error: "Two phases are matched to the same invoice." };

  const error = await db.transaction(async (tx) => {
    const [project] = await tx.select().from(projects).where(eq(projects.id, projectId));
    if (!project) return "This project no longer exists.";
    const over = rows.reduce((sum, r) => sum + r.amount, 0) - project.value;
    if (over > 0) return `The phases add up to ${formatMoney(over, project.currency)} more than the project value.`;

    const live = await tx.select({ id: invoices.id, phaseId: invoices.phaseId }).from(invoices)
      .where(and(eq(invoices.projectId, projectId), ne(invoices.status, "cancelled")));
    if (fd.get("before") !== planLinks(live)) return "An invoice changed while you were editing. Reload the page and try again.";
    if (linked.some((id) => !live.some((i) => i.id === id))) return "One of the matched invoices isn't part of this project.";

    const existing = (await tx.select({ id: phases.id }).from(phases).where(eq(phases.projectId, projectId))).map((p) => p.id);
    const kept = rows.map((r) => r.id).filter((id) => existing.includes(id));
    if (live.length) await tx.update(invoices).set({ phaseId: null }).where(inArray(invoices.id, live.map((i) => i.id)));
    await tx.delete(phases).where(and(eq(phases.projectId, projectId), notInArray(phases.id, kept)));
    for (const [position, { id, invoiceId, ...phase }] of rows.entries()) {
      const phaseId = existing.includes(id)
        ? (await tx.update(phases).set({ ...phase, position }).where(eq(phases.id, id)), id)
        : (await tx.insert(phases).values({ ...phase, projectId, position }).returning({ id: phases.id }))[0]!.id;
      if (invoiceId) await tx.update(invoices).set({ phaseId }).where(eq(invoices.id, invoiceId));
    }
    return null;
  });
  if (error) return { error };
  refresh();
  redirect(`/projects/${projectId}`);
}

// Invoices

const invoiceSchema = z.object({
  projectId: rowId, currency: z.enum(CURRENCIES),
  issueDate: date("invoice date"), dueDate: date("due date"),
  taxMode: z.enum(["none", "cgst_sgst", "igst"]), taxRate: z.coerce.number().int().min(0).max(40), notes: text(2000),
}).refine((i) => i.dueDate >= i.issueDate, "The due date is before the invoice date.");

export async function saveInvoice(id: number | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const { data, error } = parse(invoiceSchema, fd);
  if (error !== undefined) return { error };

  const [descriptions, quantities, rates] = ["description", "qty", "rate"].map((k) => fd.getAll(k).map(String));
  const items: { description: string; qtyHundredths: number; rate: number }[] = [];
  for (const [i, raw] of descriptions!.entries()) {
    const description = raw.trim().slice(0, 500);
    if (!description && !rates![i]?.trim()) continue;
    const qtyHundredths = parseHundredths(quantities![i] ?? "");
    const rate = parseHundredths(rates![i] ?? "");
    if (!description) return { error: `Describe the work on line ${i + 1}.` };
    if (!qtyHundredths || rate === null) return { error: `Enter a quantity and a rate for "${description}".` };
    items.push({ description, qtyHundredths, rate });
  }
  if (!items.length) return { error: "Add at least one line to the invoice." };
  const phaseId = Number(fd.get("phaseId")) || null;
  if (!id && phaseId) {
    const [phase] = await db.select({ projectId: phases.projectId }).from(phases).where(eq(phases.id, phaseId));
    if (phase?.projectId !== data.projectId) return { error: "This phase is no longer in the payment plan. Start again from the project." };
    const [taken] = await db.select({ n: count() }).from(invoices).where(and(eq(invoices.phaseId, phaseId), ne(invoices.status, "cancelled")));
    if (taken?.n) return { error: "This phase already has an invoice. Open it from the project." };
  }

  const savedId = await db.transaction(async (tx) => {
    let invoiceId = id;
    if (invoiceId) {
      const updated = await tx.update(invoices).set(data)
        .where(and(eq(invoices.id, invoiceId), eq(invoices.status, "draft"))).returning({ id: invoices.id });
      if (!updated.length) return null;
      await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
    } else {
      invoiceId = (await tx.insert(invoices).values({ ...data, phaseId }).returning({ id: invoices.id }))[0]!.id;
    }
    await tx.insert(invoiceItems).values(items.map((i) => ({ ...i, invoiceId: invoiceId! })));
    return invoiceId;
  });
  if (!savedId) return { error: "This invoice has been issued, so it can't be edited." };
  refresh();
  redirect(`/invoices/${savedId}`);
}

export async function issueInvoice(id: number): Promise<FormState> {
  await requireUser();
  const invoice = await getInvoice(id);
  if (invoice?.status !== "draft") return { error: "This invoice has already been issued." };
  if (invoice.total <= 0) return { error: "The total is zero. Edit the draft and add an amount first." };
  const s = await getSettings();
  if (invoice.taxMode !== "none" && !s.gstin) return { error: "Add your GSTIN in Settings before issuing an invoice with GST." };

  const fy = financialYear(invoice.issueDate);
  await db.transaction(async (tx) => {
    const [last] = await tx.select({ seq: max(invoices.seq) }).from(invoices).where(eq(invoices.fy, fy));
    const seq = Math.max(last?.seq ?? 0, s.usedSeqFy === fy ? s.usedSeq : 0) + 1;
    await tx.update(invoices).set({
      status: "issued", fy, seq, number: `${s.invoicePrefix}/${fy}/${String(seq).padStart(3, "0")}`,
      seller: toSeller(s), buyer: toBuyer(invoice.project.client),
    }).where(and(eq(invoices.id, id), eq(invoices.status, "draft")));
  }, { behavior: "immediate" });
  refresh();
  return null;
}

export async function cancelInvoice(id: number): Promise<FormState> {
  await requireUser();
  const [paid] = await db.select({ n: count() }).from(payments).where(eq(payments.invoiceId, id));
  if (paid?.n) return { error: "Remove the payments on this invoice before cancelling it." };
  await db.update(invoices).set({ status: "cancelled" }).where(and(eq(invoices.id, id), eq(invoices.status, "issued")));
  refresh();
  return null;
}

export async function deleteDraft(id: number): Promise<FormState> {
  await requireUser();
  const invoice = await getInvoice(id);
  if (invoice?.status !== "draft") return { error: "Only drafts can be deleted. Cancel this invoice instead." };
  await db.delete(invoices).where(and(eq(invoices.id, id), eq(invoices.status, "draft")));
  refresh();
  redirect("/invoices");
}

// Payments

const paymentSchema = z.object({
  date: date("payment date").refine((d) => d <= today(), "The payment date is in the future."),
  amount: money("the amount received"), tds: money("the TDS"), amountInr: money("the rupees received"), note: text(),
});

export async function addPayment(invoiceId: number, _: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const { data, error } = parse(paymentSchema, fd);
  if (error !== undefined) return { error };
  const invoice = await getInvoice(invoiceId);
  if (invoice?.status !== "issued") return { error: "Issue the invoice before recording a payment." };

  const isInr = invoice.currency === "INR";
  const tds = isInr ? data.tds : 0;
  const amountInr = isInr ? data.amount : data.amountInr;
  if (data.amount + tds <= 0) return { error: "Enter the amount received." };
  if (!isInr && !amountInr) return { error: "Enter how many rupees reached your bank." };
  if (data.amount + tds > invoice.balance)
    return { error: `That is more than the ${formatMoney(invoice.balance, invoice.currency)} still due.` };

  await db.insert(payments).values({ invoiceId, date: data.date, amount: data.amount, tds, amountInr, note: data.note });
  refresh();
  return { ok: "Payment recorded." };
}

export async function deletePayment(id: number): Promise<FormState> {
  await requireUser();
  await db.delete(payments).where(eq(payments.id, id));
  refresh();
  return null;
}

// Settings

const settingsSchema = z.object({
  businessName: required("Enter your business name."), email, address: text(500), state: text(), gstin,
  pan: text(10).transform((s) => s.toUpperCase()), sac: text(8), paymentDetails: text(1000), invoiceNotes: text(2000),
  invoicePrefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,6}$/, "Use 1 to 6 letters or digits for the invoice prefix."),
  paymentTermsDays: z.coerce.number({ error: "Enter payment terms in days." }).int().min(0).max(365),
  usedSeq: z.coerce.number({ error: "Enter the last invoice number as a whole number." }).int().min(0).max(9999),
});

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const { data, error } = parse(settingsSchema, fd);
  if (error !== undefined) return { error };
  await db.update(settings).set({ ...data, usedSeqFy: financialYear(today()) }).where(eq(settings.id, 1));
  refresh();
  return { ok: "Settings saved." };
}
