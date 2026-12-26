"use client";
import { useRef, useState } from "react";
import { savePlan } from "@/app/actions";
import { formatMoney, parseHundredths, toInput } from "@/lib/money";
import { ActionForm } from "./form";
import { Field } from "./ui";

export type PlanRow = { id?: number; name: string; amount: number; dueDate: string; invoiceId?: number };
type Row = { key: number; id?: number; name: string; percent: string; amount: string; dueDate: string; invoiceId: string };

export function PlanForm({ project, rows: initial, invoices, before }: {
  project: { id: number; value: number; currency: string };
  rows: PlanRow[]; invoices: { id: number; label: string }[]; before: string;
}) {
  const { value } = project;
  const percentOf = (amount: number) => (value ? String(Math.round((amount / value) * 10_000) / 100) : "");
  const nextKey = useRef(initial.length);
  const [rows, setRows] = useState<Row[]>(() => initial.map((r, key) => ({
    key, id: r.id, name: r.name, dueDate: r.dueDate, invoiceId: String(r.invoiceId ?? ""),
    amount: r.amount ? toInput(r.amount) : "", percent: r.amount ? percentOf(r.amount) : "",
  })));
  const edit = (key: number, change: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const left = value - rows.reduce((sum, r) => sum + (parseHundredths(r.amount) ?? 0), 0);

  // Percent is a shortcut for filling in the amount. Only the amount is saved.
  const setPercent = (key: number, percent: string) => {
    const p = parseHundredths(percent);
    edit(key, { percent, amount: p === null ? "" : toInput(Math.round((value * p) / 10_000)) });
  };
  const setAmount = (key: number, amount: string) => {
    const a = parseHundredths(amount);
    edit(key, { amount, percent: a === null ? "" : percentOf(a) });
  };
  const add = () => setRows((rs) => [...rs, {
    key: nextKey.current++, name: "", dueDate: "", invoiceId: "",
    amount: left > 0 ? toInput(left) : "", percent: left > 0 ? percentOf(left) : "",
  }]);

  return (
    <ActionForm action={savePlan.bind(null, project.id)} submit="Save plan">
      <input type="hidden" name="before" value={before} />
      {rows.map((r, i) => (
        <div className="phase" key={r.key} role="group" aria-label={`Phase ${i + 1}`}>
          <Field label="Phase"><input name="name" value={r.name} placeholder="Advance" onChange={(e) => edit(r.key, { name: e.target.value })} /></Field>
          <Field label="%"><input inputMode="decimal" value={r.percent} onChange={(e) => setPercent(r.key, e.target.value)} /></Field>
          <Field label={`Amount (${project.currency})`}><input name="amount" inputMode="decimal" value={r.amount} onChange={(e) => setAmount(r.key, e.target.value)} /></Field>
          <Field label="Expected"><input name="dueDate" type="date" value={r.dueDate} onChange={(e) => edit(r.key, { dueDate: e.target.value })} /></Field>
          <button type="button" className="icon" aria-label={`Remove phase ${i + 1}`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>×</button>
          <input type="hidden" name="phaseId" value={r.id ?? ""} />
          {invoices.length ? (
            <div className="match"><Field label="Invoice">
              <select name="invoiceId" value={r.invoiceId} onChange={(e) => edit(r.key, { invoiceId: e.target.value })}>
                <option value="">Not invoiced yet</option>
                {invoices.map((inv) => <option key={inv.id} value={inv.id}>{inv.label}</option>)}
              </select>
            </Field></div>
          ) : <input type="hidden" name="invoiceId" value="" />}
        </div>
      ))}
      <button type="button" className="button quiet" onClick={add}>Add phase</button>
      <p className={left < 0 ? "plan-note late" : "plan-note muted"} aria-live="polite">
        {left === 0 ? "The phases add up to the full project value."
          : left > 0 ? `${formatMoney(left, project.currency)} left to assign.`
          : `${formatMoney(-left, project.currency)} more than the project value.`}
      </p>
    </ActionForm>
  );
}
