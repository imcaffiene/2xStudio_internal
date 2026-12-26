import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addPayment, cancelInvoice, deleteDraft, deletePayment, issueInvoice } from "@/app/actions";
import { ActionButton, ActionForm, PrintButton } from "@/components/form";
import { Field, StateTag, Wordmark } from "@/components/ui";
import { getUser, requireUser } from "@/lib/auth";
import { getInvoice, getSettings, toBuyer, toSeller } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { lineAmount } from "@/lib/invoice";
import { formatExact, formatMoney, toInput } from "@/lib/money";

type Props = { params: Promise<{ id: string }> };

// Browsers use the page title as the PDF file name.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const inv = (await getUser()) && (await getInvoice(Number((await params).id) || 0));
  if (!inv) return {};
  return { title: { absolute: inv.number ? `${inv.number.replaceAll("/", "-")} ${inv.buyer?.name ?? ""}`.trim() : "Draft invoice" } };
}

export default async function InvoicePage({ params }: Props) {
  await requireUser();
  const inv = await getInvoice(Number((await params).id) || 0);
  if (!inv) notFound();
  const s = await getSettings();
  const seller = inv.seller ?? toSeller(s);
  const buyer = inv.buyer ?? toBuyer(inv.project.client);
  const cash = (n: number) => formatExact(n, inv.currency);
  const isInr = inv.currency === "INR";
  const missing = [!s.address && "your address", !s.paymentDetails && "your bank or UPI details", !inv.project.client.address && "the client's address"].filter(Boolean);

  return (
    <div className="wrap page invoice-layout">
      <article className="sheet">
        <header>
          <Wordmark />
          <div className="num">
            <h1>{inv.taxMode === "none" ? "Invoice" : "Tax invoice"}</h1>
            <p>{inv.status === "cancelled" ? `${inv.number}, cancelled` : inv.number ?? "Draft, not yet issued"}</p>
          </div>
        </header>
        <div className="parties">
          <div>
            <h2>From</h2>
            <b>{seller.businessName}</b>
            <p>{seller.address}</p>
            {seller.state && <p>{seller.state}, India</p>}
            <p>{seller.email}</p>
            {seller.gstin && <p>GSTIN {seller.gstin}</p>}
            {seller.pan && <p>PAN {seller.pan}</p>}
          </div>
          <div>
            <h2>Billed to</h2>
            <b>{buyer.name}</b>
            {buyer.contact && <p>{buyer.contact}</p>}
            <p>{buyer.address}</p>
            <p>{[buyer.state, buyer.country].filter(Boolean).join(", ")}</p>
            <p>{buyer.email}</p>
            {buyer.gstin && <p>GSTIN {buyer.gstin}</p>}
          </div>
          <dl>
            <dt>Invoice date</dt><dd>{formatDate(inv.issueDate)}</dd>
            <dt>Due date</dt><dd>{formatDate(inv.dueDate)}</dd>
            {inv.taxMode !== "none" && <><dt>Place of supply</dt><dd>{buyer.state || seller.state}</dd>{seller.sac && <><dt>SAC</dt><dd>{seller.sac}</dd></>}</>}
          </dl>
        </div>
        <table>
          <thead><tr><th>Work</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount</th></tr></thead>
          <tbody>{inv.items.map((i) => <tr key={i.id}><td>{i.description}</td><td className="num">{toInput(i.qtyHundredths)}</td><td className="num">{cash(i.rate)}</td><td className="num">{cash(lineAmount(i))}</td></tr>)}</tbody>
        </table>
        <dl className="totals">
          {inv.taxes.length > 0 && <div><dt>Subtotal</dt><dd>{cash(inv.subtotal)}</dd></div>}
          {inv.taxes.map((t) => <div key={t.label}><dt>{t.label}</dt><dd>{cash(t.amount)}</dd></div>)}
          <div className="grand"><dt>Total</dt><dd>{cash(inv.total)}</dd></div>
          {inv.paid > 0 && <><div><dt>Paid</dt><dd>{cash(inv.paid)}</dd></div><div><dt>Still due</dt><dd>{cash(inv.balance)}</dd></div></>}
        </dl>
        <footer>
          {seller.paymentDetails && <div><h2>Pay to</h2><p>{seller.paymentDetails}</p></div>}
          {inv.notes && <div><h2>Notes</h2><p>{inv.notes}</p></div>}
        </footer>
      </article>

      <aside>
        <StateTag state={inv.state} text={inv.stateText} />
        <p><Link href={`/projects/${inv.projectId}`}>{inv.project.name}</Link></p>

        {inv.status === "draft" && <>
          {missing.length > 0 && <p className="notice">This invoice is missing {missing.join(", ")}. Add {missing.length > 1 ? "them" : "it"} in <Link href="/settings">Settings</Link> or on the <Link href={`/clients/${inv.project.clientId}`}>client</Link>.</p>}
          <p className="muted">Issuing gives the invoice its number and locks it. Then you can save it as a PDF to send.</p>
          <div className="stack">
            <ActionButton action={issueInvoice.bind(null, inv.id)} className="button">Issue invoice</ActionButton>
            <Link className="button quiet" href={`/invoices/${inv.id}/edit`}>Edit draft</Link>
            <ActionButton action={deleteDraft.bind(null, inv.id)} confirm="Delete this draft? This can't be undone." className="text-button red">Delete draft</ActionButton>
          </div>
        </>}

        {inv.status !== "draft" && <PrintButton />}

        {inv.payments.length > 0 && <section>
          <h2>Payments</h2>
          <ul className="list">
            {inv.payments.map((p) => (
              <li key={p.id}>
                <div>{formatMoney(p.amount, inv.currency)}<small>{formatDate(p.date)}{p.tds > 0 && `, plus ${formatMoney(p.tds)} TDS`}{!isInr && `, ${formatMoney(p.amountInr)} received`}{p.note && `, ${p.note}`}</small></div>
                <ActionButton action={deletePayment.bind(null, p.id)} confirm="Remove this payment? The invoice balance will go back up." className="text-button">Remove</ActionButton>
              </li>
            ))}
          </ul>
        </section>}

        {inv.balance > 0 && <section>
          <h2>Record a payment</h2>
          {/* Keyed by balance so the suggested amount refreshes after each payment. */}
          <ActionForm key={inv.balance} action={addPayment.bind(null, inv.id)} submit="Record payment" className="form single">
            <Field label="Date received"><input type="date" name="date" defaultValue={today()} max={today()} required /></Field>
            <Field label={`Amount received (${inv.currency})`}><input name="amount" inputMode="decimal" defaultValue={toInput(inv.balance)} required /></Field>
            {isInr
              ? <Field label="TDS deducted" hint="If the client withheld tax, enter it here and reduce the amount above to what reached your bank."><input name="tds" inputMode="decimal" placeholder="0" /></Field>
              : <Field label="Rupees that reached your bank" hint="After conversion and fees. Revenue is counted from this."><input name="amountInr" inputMode="decimal" required /></Field>}
            <Field label="Note"><input name="note" placeholder="UPI, bank reference" /></Field>
          </ActionForm>
        </section>}

        {inv.status === "issued" && !inv.payments.length && <div className="danger"><ActionButton action={cancelInvoice.bind(null, inv.id)} confirm={`Cancel ${inv.number}? It keeps its number but can no longer be paid.`} className="text-button red">Cancel invoice</ActionButton></div>}
      </aside>
    </div>
  );
}
