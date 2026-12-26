import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Buyer, Seller } from "@/lib/invoice";

// Money is always stored as integer minor units (paise, cents).
// Calendar dates are stored as "YYYY-MM-DD" text, so they never shift with timezones.
const id = () => integer("id").primaryKey({ autoIncrement: true });

export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
});

export const loginFailures = sqliteTable("login_failures", {
  id: id(),
  email: text("email").notNull(),
  at: integer("at").notNull(),
}, (t) => [index("login_failures_email").on(t.email, t.at)]);

export const clients = sqliteTable("clients", {
  id: id(),
  name: text("name").notNull(),
  contact: text("contact").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  state: text("state").notNull().default(""),
  country: text("country").notNull().default("India"),
  gstin: text("gstin").notNull().default(""),
});

export const projects = sqliteTable("projects", {
  id: id(),
  clientId: integer("client_id").notNull().references(() => clients.id),
  name: text("name").notNull(),
  status: text("status", { enum: ["lead", "active", "paused", "completed", "lost"] }).notNull(),
  stage: text("stage", { enum: ["discovery", "design", "build", "launch", "support"] }).notNull(),
  currency: text("currency").notNull().default("INR"),
  value: integer("value").notNull().default(0),
  startDate: text("start_date").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
});

/** One part of a project's payment plan, such as "Advance". Whether it is paid comes from its invoice. */
export const phases = sqliteTable("phases", {
  id: id(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  name: text("name").notNull(),
  amount: integer("amount").notNull(), // before GST, in the project currency
  dueDate: text("due_date").notNull().default(""),
}, (t) => [index("phases_project").on(t.projectId)]);

export const invoices = sqliteTable("invoices", {
  id: id(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  phaseId: integer("phase_id").references(() => phases.id, { onDelete: "set null" }),
  // Drafts have no number. It is assigned on issue so the sequence never has gaps.
  number: text("number"),
  fy: text("fy"),
  seq: integer("seq"),
  status: text("status", { enum: ["draft", "issued", "cancelled"] }).notNull().default("draft"),
  currency: text("currency").notNull(),
  issueDate: text("issue_date").notNull(),
  dueDate: text("due_date").notNull(),
  taxMode: text("tax_mode", { enum: ["none", "cgst_sgst", "igst"] }).notNull(),
  taxRate: integer("tax_rate").notNull().default(18),
  notes: text("notes").notNull().default(""),
  // Frozen on issue, so later edits to a client or settings don't rewrite old invoices.
  seller: text("seller", { mode: "json" }).$type<Seller>(),
  buyer: text("buyer", { mode: "json" }).$type<Buyer>(),
}, (t) => [
  uniqueIndex("invoices_number").on(t.number),
  uniqueIndex("invoices_fy_seq").on(t.fy, t.seq),
  index("invoices_project").on(t.projectId),
  // A phase is billed once. Cancelling its invoice frees it to be billed again.
  uniqueIndex("invoices_phase").on(t.phaseId).where(sql`status <> 'cancelled'`),
]);

export const invoiceItems = sqliteTable("invoice_items", {
  id: id(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  qtyHundredths: integer("qty_hundredths").notNull(),
  rate: integer("rate").notNull(),
}, (t) => [index("invoice_items_invoice").on(t.invoiceId)]);

export const payments = sqliteTable("payments", {
  id: id(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  amount: integer("amount").notNull(), // in the invoice currency
  tds: integer("tds").notNull().default(0), // tax the client withheld, INR invoices only
  amountInr: integer("amount_inr").notNull(), // what `amount` came to in rupees
  note: text("note").notNull().default(""),
}, (t) => [index("payments_invoice").on(t.invoiceId)]);

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(), // always 1
  businessName: text("business_name").notNull().default("2xStudio"),
  email: text("email").notNull().default("project@2xstudio.in"),
  address: text("address").notNull().default(""),
  state: text("state").notNull().default(""),
  gstin: text("gstin").notNull().default(""),
  pan: text("pan").notNull().default(""),
  sac: text("sac").notNull().default("998314"),
  paymentDetails: text("payment_details").notNull().default(""),
  invoiceNotes: text("invoice_notes").notNull().default(""),
  invoicePrefix: text("invoice_prefix").notNull().default("2X"),
  paymentTermsDays: integer("payment_terms_days").notNull().default(15),
  // Invoices already numbered elsewhere in `usedSeqFy`, so numbering continues from there.
  usedSeq: integer("used_seq").notNull().default(0),
  usedSeqFy: text("used_seq_fy").notNull().default(""),
});

export const clientsRelations = relations(clients, ({ many }) => ({ projects: many(projects) }));
export const projectsRelations = relations(projects, ({ one, many }) => ({
  client: one(clients, { fields: [projects.clientId], references: [clients.id] }),
  invoices: many(invoices),
  phases: many(phases),
}));
export const phasesRelations = relations(phases, ({ one }) => ({
  project: one(projects, { fields: [phases.projectId], references: [projects.id] }),
}));
export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  project: one(projects, { fields: [invoices.projectId], references: [projects.id] }),
  items: many(invoiceItems),
  payments: many(payments),
}));
export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
  invoice: one(invoices, { fields: [invoiceItems.invoiceId], references: [invoices.id] }),
}));
export const paymentsRelations = relations(payments, ({ one }) => ({
  invoice: one(invoices, { fields: [payments.invoiceId], references: [invoices.id] }),
}));
