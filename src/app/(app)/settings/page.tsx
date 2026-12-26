import type { Metadata } from "next";
import { saveSettings } from "@/app/actions";
import { StateSelect } from "@/components/client-form";
import { ActionForm } from "@/components/form";
import { Field, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { financialYear, today } from "@/lib/dates";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser();
  const s = await getSettings();
  const fy = financialYear(today());
  return (
    <div className="wrap page narrow">
      <PageHead title="Settings" sub="These details print on every new invoice." />
      <ActionForm action={saveSettings} submit="Save settings" className="form">
        <Field label="Business name"><input name="businessName" defaultValue={s.businessName} required /></Field>
        <Field label="Email"><input name="email" type="email" defaultValue={s.email} /></Field>
        <Field label="Address" wide><textarea name="address" rows={3} defaultValue={s.address} /></Field>
        <Field label="State"><StateSelect value={s.state} /></Field>
        <Field label="PAN"><input name="pan" defaultValue={s.pan} maxLength={10} /></Field>
        <Field label="GSTIN" hint="Leave empty if you aren't registered. New invoices then default to no GST."><input name="gstin" defaultValue={s.gstin} maxLength={15} /></Field>
        <Field label="SAC code" hint="Printed on GST invoices. 998314 is IT design and development."><input name="sac" defaultValue={s.sac} /></Field>
        <Field label="Bank or UPI details" hint="Account name, number, IFSC, UPI ID. Add SWIFT for clients abroad." wide><textarea name="paymentDetails" rows={4} defaultValue={s.paymentDetails} /></Field>
        <Field label="Default invoice notes" wide><textarea name="invoiceNotes" rows={3} defaultValue={s.invoiceNotes} /></Field>
        <Field label="Payment terms, in days"><input name="paymentTermsDays" type="number" min={0} max={365} defaultValue={s.paymentTermsDays} required /></Field>
        <Field label="Invoice prefix" hint={`Numbers look like ${s.invoicePrefix}/${fy}/001.`}><input name="invoicePrefix" defaultValue={s.invoicePrefix} maxLength={6} required /></Field>
        <Field label={`Invoices already sent in 20${fy}`} hint="If you've billed elsewhere this year, enter your last number. Numbering continues from the next one." wide><input name="usedSeq" type="number" min={0} max={9999} defaultValue={s.usedSeqFy === fy ? s.usedSeq : 0} required /></Field>
      </ActionForm>
    </div>
  );
}
