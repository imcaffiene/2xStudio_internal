"use client";
import { useRef, useState } from "react";
import { saveInvoice } from "@/app/actions";
import { invoiceTotals, lineAmount, type TaxMode } from "@/lib/invoice";
import { CURRENCIES, formatMoney, parseHundredths, toInput } from "@/lib/money";
import { ActionForm } from "./form";
import { Field } from "./ui";

type Line = { key: number; description: string; qty: string; rate: string };
export type InvoiceDraft = {
  projectId: number; phaseId?: number; currency: string; issueDate: string; dueDate: string; taxMode: TaxMode; taxRate: number; notes: string;
  items: { description: string; qtyHundredths: number; rate: number }[];
};

const parsed = (l: Line) => ({ qtyHundredths: parseHundredths(l.qty) ?? 0, rate: parseHundredths(l.rate) ?? 0 });

export function InvoiceForm({ id, draft }: { id?: number; draft: InvoiceDraft }) {
  const nextKey = useRef(draft.items.length);
  const [lines, setLines] = useState<Line[]>(() => draft.items.map((i, key) => ({
    key, description: i.description, qty: toInput(i.qtyHundredths), rate: i.rate ? toInput(i.rate) : "",
  })));
  const [currency, setCurrency] = useState(draft.currency);
  const [taxMode, setTaxMode] = useState(draft.taxMode);
  const [taxRate, setTaxRate] = useState(draft.taxRate);
  const edit = (key: number, change: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...change } : l)));
  const totals = invoiceTotals({ items: lines.map(parsed), taxMode, taxRate });

  return (
    <ActionForm action={saveInvoice.bind(null, id ?? null)} submit="Save draft" className="form">
      <input type="hidden" name="projectId" value={draft.projectId} />
      {draft.phaseId && <input type="hidden" name="phaseId" value={draft.phaseId} />}
      <Field label="Invoice date"><input type="date" name="issueDate" defaultValue={draft.issueDate} required /></Field>
      <Field label="Due date"><input type="date" name="dueDate" defaultValue={draft.dueDate} required /></Field>

      <div className="lines wide">
        <div className="line line-head" aria-hidden="true"><span>Work</span><span>Qty</span><span>Rate</span><span className="num">Amount</span><span /></div>
        {lines.map((l, i) => (
          <div className="line" key={l.key}>
            <input name="description" aria-label={`Line ${i + 1} description`} placeholder="Design and build, first milestone" value={l.description} onChange={(e) => edit(l.key, { description: e.target.value })} />
            <input name="qty" aria-label={`Line ${i + 1} quantity`} inputMode="decimal" value={l.qty} onChange={(e) => edit(l.key, { qty: e.target.value })} />
            <input name="rate" aria-label={`Line ${i + 1} rate`} inputMode="decimal" placeholder="0" value={l.rate} onChange={(e) => edit(l.key, { rate: e.target.value })} />
            <output className="num">{formatMoney(lineAmount(parsed(l)), currency)}</output>
            <button type="button" className="icon" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>×</button>
          </div>
        ))}
        <button type="button" className="button quiet" onClick={() => setLines((ls) => [...ls, { key: nextKey.current++, description: "", qty: "1", rate: "" }])}>Add line</button>
      </div>

      <Field label="Currency"><select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <div className="pair">
        <Field label="GST">
          <select name="taxMode" value={taxMode} onChange={(e) => setTaxMode(e.target.value as TaxMode)}>
            <option value="none">No GST</option>
            <option value="cgst_sgst">CGST + SGST (same state)</option>
            <option value="igst">IGST (another state)</option>
          </select>
        </Field>
        {taxMode === "none"
          ? <input type="hidden" name="taxRate" value={taxRate} />
          : <Field label="Rate %"><input name="taxRate" type="number" min={0} max={40} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} /></Field>}
      </div>
      <Field label="Notes on the invoice" wide><textarea name="notes" rows={3} defaultValue={draft.notes} /></Field>

      <dl className="totals wide">
        <div><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal, currency)}</dd></div>
        {totals.taxes.map((t) => <div key={t.label}><dt>{t.label}</dt><dd>{formatMoney(t.amount, currency)}</dd></div>)}
        <div className="grand"><dt>Total</dt><dd>{formatMoney(totals.total, currency)}</dd></div>
      </dl>
    </ActionForm>
  );
}
