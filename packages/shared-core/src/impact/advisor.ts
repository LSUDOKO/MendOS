// R9: Repair-or-Replace Advisor — deterministic cost and e-waste comparison.
import weights from "./weights.json";
import type { DeviceType } from "../schemas/diagnosis";

export type AdvisorInput = {
  category: DeviceType;
  partCostUsd?: [number, number];
  minutes: number;
  locked: boolean;
  replacementPriceUsd?: [number, number];
  proRepairUsd?: [number, number];
};

export type AdvisorOption = {
  id: "diy" | "repair_cafe" | "pro" | "replace";
  label: string;
  costUsd: [number, number];
  timeNote: string;
  eWasteAvoidedKg: number;
  available: boolean;
  note: string;
};

export type AdvisorResult = {
  recommended: "diy" | "repair_cafe" | "pro" | "replace";
  eWasteKg: number;
  options: AdvisorOption[];
};

const DEFAULT_REPLACEMENT: Record<DeviceType, [number, number]> = {
  router: [60, 150],
  modem: [70, 160],
  washer: [450, 950],
  dishwasher: [400, 850],
  monitor: [150, 380],
  pc: [500, 1200],
  bike: [250, 700],
  charger: [20, 50],
  other: [80, 250],
};

const DEFAULT_PRO: Record<DeviceType, [number, number]> = {
  router: [50, 100],
  modem: [50, 100],
  washer: [120, 280],
  dishwasher: [110, 250],
  monitor: [80, 180],
  pc: [80, 200],
  bike: [40, 120],
  charger: [25, 60],
  other: [70, 180],
};

export function adviseRepairOrReplace(input: AdvisorInput): AdvisorResult {
  const eWasteKg = +(weights[input.category] ?? weights.other).toFixed(2);
  const replaceCost = input.replacementPriceUsd ?? DEFAULT_REPLACEMENT[input.category] ?? [80, 250];
  const proCost = input.proRepairUsd ?? DEFAULT_PRO[input.category] ?? [70, 180];
  const partCost: [number, number] = input.partCostUsd ?? [0, 20];

  const options: AdvisorOption[] = [
    {
      id: "diy",
      label: "DIY repair",
      costUsd: partCost,
      timeNote: `~${input.minutes} min`,
      eWasteAvoidedKg: eWasteKg,
      available: !input.locked,
      note: input.locked ? "Blocked by safety rules." : "Lowest cost; keeps the device in use.",
    },
    {
      id: "repair_cafe",
      label: "Community repair café",
      costUsd: [partCost[0], partCost[1] + 10],
      timeNote: "1–2 hours (drop-in)",
      eWasteAvoidedKg: eWasteKg,
      available: true,
      note: "Volunteer-guided fix; bring parts if needed.",
    },
    {
      id: "pro",
      label: "Licensed technician",
      costUsd: proCost,
      timeNote: "1–5 days",
      eWasteAvoidedKg: eWasteKg,
      available: true,
      note: input.locked ? "Recommended for safety-locked faults." : "Good when parts or tools are specialized.",
    },
    {
      id: "replace",
      label: "Replace & recycle old unit",
      costUsd: replaceCost,
      timeNote: "Same day–3 days",
      eWasteAvoidedKg: 0,
      available: true,
      note: `Generates ~${eWasteKg} kg e-waste; drop off old unit at a certified recycler.`,
    },
  ];

  let recommended: AdvisorResult["recommended"] = "diy";
  if (input.locked) {
    recommended = proCost[1] <= replaceCost[0] * 0.85 ? "pro" : "replace";
  } else if (partCost[0] > replaceCost[1] * 0.7) {
    recommended = "repair_cafe";
  }

  return { recommended, eWasteKg, options };
}
