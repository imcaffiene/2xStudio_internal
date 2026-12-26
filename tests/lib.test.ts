import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, financialYear, fyMonths, isDate } from "../src/lib/dates";
import { invoiceState, invoiceTotals, paymentRevenue, settled, stateLabel, suggestTaxMode } from "../src/lib/invoice";
import { formatTotals, parseHundredths } from "../src/lib/money";
import { splitValue } from "../src/lib/phases";

test("financial year turns over on 1 April", () => {
  assert.equal(financialYear("2027-03-31"), "26-27");
  assert.equal(financialYear("2027-04-01"), "27-28");
  assert.deepEqual([fyMonths("26-27")[0], fyMonths("26-27")[8], fyMonths("26-27")[11]], ["2026-04", "2026-12", "2027-03"]);
});
test("dates", () => {
  assert.equal(addDays("2026-12-26", 15), "2027-01-10");
  assert.equal(isDate("2026-02-30"), false);
  assert.equal(isDate("2026-02-28"), true);
});
test("amounts parse exactly", () => {
  assert.equal(parseHundredths("1,20,000.5"), 12000050);
  assert.equal(parseHundredths("0.29"), 29);
  for (const bad of ["", "-5", "1.234", "abc", "1e5"]) assert.equal(parseHundredths(bad), null);
});
test("GST totals", () => {
  const items = [{ qtyHundredths: 150, rate: 100000 }, { qtyHundredths: 100, rate: 50000 }];
  assert.equal(invoiceTotals({ items, taxMode: "none", taxRate: 18 }).total, 200000);
  assert.equal(invoiceTotals({ items, taxMode: "igst", taxRate: 18 }).total, 236000);
  assert.deepEqual(invoiceTotals({ items, taxMode: "cgst_sgst", taxRate: 18 }).taxes.map((t) => t.amount), [18000, 18000]);
});
test("TDS settles the invoice, and GST is not revenue", () => {
  const t = { subtotal: 100000, total: 118000 };
  const p = { amount: 108000, tds: 10000, amountInr: 108000 };
  assert.equal(settled([p]), t.total);
  assert.equal(paymentRevenue(p, t), 100000);
});
test("foreign payments count at the rupees received", () => {
  assert.equal(paymentRevenue({ amount: 100000, tds: 0, amountInr: 8850000 }, { subtotal: 100000, total: 100000 }), 8850000);
});
test("invoice state", () => {
  const inv = { status: "issued" as const, dueDate: "2026-12-26" };
  assert.equal(invoiceState(inv, 100, "2026-12-26"), "awaiting");
  assert.equal(invoiceState(inv, 100, "2026-12-27"), "overdue");
  assert.equal(invoiceState(inv, 0, "2026-12-27"), "paid");
  assert.equal(stateLabel("overdue", "2026-12-26", "2026-12-27"), "1 day overdue");
});
test("payment plan split always adds up to the project value", () => {
  assert.deepEqual(splitValue(20000000, [30, 40, 30]), [6000000, 8000000, 6000000]);
  // Whole rupees, with the last phase taking what rounding leaves over.
  assert.deepEqual(splitValue(10000100, [50, 50]), [5000100, 5000000]);
  assert.equal(splitValue(9999999, [25, 25, 25, 25]).reduce((a, b) => a + b), 9999999);
});
test("GST suggestion", () => {
  const seller = { gstin: "X", state: "Bihar" };
  assert.equal(suggestTaxMode(seller, { state: "Bihar", country: "India" }), "cgst_sgst");
  assert.equal(suggestTaxMode(seller, { state: "Delhi", country: "India" }), "igst");
  assert.equal(suggestTaxMode(seller, { state: "", country: "USA" }), "none");
  assert.equal(suggestTaxMode({ gstin: "", state: "" }, { state: "Delhi", country: "India" }), "none");
});
test("currencies are never added together", () => {
  assert.equal(formatTotals([{ currency: "INR", amount: 12000000 }, { currency: "USD", amount: 50000 }, { currency: "INR", amount: 100 }]), "₹1,20,001 + $500");
});
