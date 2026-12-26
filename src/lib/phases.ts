export const PRESETS = [
  { key: "50-50", label: "50 / 50", phases: [["Advance", 50], ["On delivery", 50]] },
  { key: "30-40-30", label: "30 / 40 / 30", phases: [["Advance", 30], ["Midway", 40], ["On delivery", 30]] },
  { key: "25x4", label: "4 × 25", phases: [["Advance", 25], ["Design approved", 25], ["Build complete", 25], ["Launch", 25]] },
] as const;

/** Splits a value into whole-rupee parts. The last part takes whatever rounding leaves over. */
export function splitValue(value: number, percents: readonly number[]) {
  const parts = percents.slice(0, -1).map((p) => Math.round((value * p) / 10_000) * 100);
  return [...parts, value - parts.reduce((a, b) => a + b, 0)];
}

/** Fingerprint of which invoices belong to which phases, to notice changes made while a plan is being edited. */
export const planLinks = (invoices: { id: number; phaseId: number | null }[]) =>
  invoices.map((i) => `${i.id}:${i.phaseId ?? ""}`).sort().join(",");
