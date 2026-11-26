import weights from "./weights.json";
import type { DeviceType } from "../schemas/diagnosis";

export type RepairOutcome = {
  category: DeviceType;
  fixed: boolean;
  replacementPriceUsd?: [number, number];
  partsCostUsd?: number;
};

export type ImpactTotals = {
  repairsFixed: number;
  savedUsd: [number, number]; // range: low, high
  kgAvoided: number;
  label: "estimate";
};

/** F11: deterministic savings and e-waste estimate from the user's own repair log. */
export function impactTotals(outcomes: RepairOutcome[]): ImpactTotals {
  let lo = 0;
  let hi = 0;
  let kg = 0;
  let fixed = 0;
  for (const o of outcomes) {
    if (!o.fixed) continue;
    fixed++;
    const parts = o.partsCostUsd ?? 0;
    if (o.replacementPriceUsd) {
      lo += Math.max(0, o.replacementPriceUsd[0] - parts);
      hi += Math.max(0, o.replacementPriceUsd[1] - parts);
    }
    kg += weights[o.category] ?? weights.other;
  }
  return { repairsFixed: fixed, savedUsd: [lo, hi], kgAvoided: +kg.toFixed(2), label: "estimate" };
}
