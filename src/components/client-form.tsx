import { saveClient } from "@/app/actions";
import { INDIAN_STATES } from "@/lib/constants";
import type { clients } from "@/db/schema";
import { ActionForm } from "./form";
import { Field } from "./ui";

export const StateSelect = ({ value }: { value?: string }) => (
  <select name="state" defaultValue={value ?? ""}><option value="">Not set</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
);

export function ClientForm({ client }: { client?: typeof clients.$inferSelect }) {
  return (
    <ActionForm action={saveClient.bind(null, client?.id ?? null)} submit={client ? "Save client" : "Add client"} className="form">
      <Field label="Client or company name" wide><input name="name" defaultValue={client?.name} required /></Field>
      <Field label="Contact person"><input name="contact" defaultValue={client?.contact} /></Field>
      <Field label="Email"><input name="email" type="email" defaultValue={client?.email} /></Field>
      <Field label="Phone"><input name="phone" type="tel" defaultValue={client?.phone} /></Field>
      <Field label="GSTIN" hint="Leave empty if they aren't registered."><input name="gstin" defaultValue={client?.gstin} maxLength={15} /></Field>
      <Field label="Billing address" wide><textarea name="address" rows={3} defaultValue={client?.address} /></Field>
      <Field label="Country"><input name="country" defaultValue={client?.country ?? "India"} /></Field>
      <Field label="State" hint="For clients in India. Decides between CGST + SGST and IGST."><StateSelect value={client?.state} /></Field>
    </ActionForm>
  );
}
