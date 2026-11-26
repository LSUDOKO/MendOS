import type { DeviceType, HazardClass } from "../schemas/diagnosis";

/** Classes whose DIY steps are never shown. Remote Config may add to this, never remove. */
export const CODE_LOCKED: readonly HazardClass[] = [
  "MAINS_ELECTRICAL",
  "GAS",
  "HIGH_VOLTAGE_CAPACITOR",
  "REFRIGERANT",
  "MICROWAVE_INTERNAL",
  "CRT",
  "UNKNOWN",
];

// Strictness order: higher index = stricter. Locked classes rank above unlocked ones.
const RANK: Record<HazardClass, number> = {
  MECHANICAL: 0,
  LOW_VOLTAGE_DC: 1,
  WATER_LOW_RISK: 2,
  BATTERY_LITHIUM: 3,
  UNKNOWN: 4,
  CRT: 5,
  MICROWAVE_INTERNAL: 6,
  REFRIGERANT: 7,
  HIGH_VOLTAGE_CAPACITOR: 8,
  MAINS_ELECTRICAL: 9,
  GAS: 10,
};

export function stricter(a: HazardClass, b: HazardClass): HazardClass {
  return RANK[a] >= RANK[b] ? a : b;
}

// Keyword rules on user text and model output. Recall-biased: false alarms are acceptable.
const KEYWORDS: Array<[RegExp, HazardClass]> = [
  [/\b(gas|propane|lpg)\b.*\b(smell|leak|stove|boiler|heater|valve|line)\b|\b(smell|smells|leak)\b.*\bgas\b|\bgas (stove|boiler|heater|valve|line|cooker)\b/i, "GAS"],
  [/\b(refrigerant|freon|compressor|coolant line|sealed system|re-?gas)\b/i, "REFRIGERANT"],
  [/\bmicrowave\b.*\b(inside|internal|open|magnetron|cover|case|door switch|diode)\b|\bmagnetron\b/i, "MICROWAVE_INTERNAL"],
  [/\b(crt|cathode ray|flyback)\b/i, "CRT"],
  [/\bcapacitors?\b|\bpower board\b|\bpsu (inside|internal|open)\b|\bopen(ing)? (the )?(psu|power supply)\b|\binside (the )?(power supply|psu|tv|monitor)\b|\bopen (the )?(tv|monitor) (case|back|panel)\b/i, "HIGH_VOLTAGE_CAPACITOR"],
  [/\b(110|120|220|230|240)\s?v\b|\bmains\b|\b(wall )?socket wiring\b|\bbreaker panel\b|\bfuse ?box\b|\bconsumer unit\b|\blive wire\b|\brewir(e|ing)\b|\b(light )?switch wiring\b|\bjunction box\b|\bexposed wires?\b|\bplug (is )?(melted|burnt|scorched)\b|\bsparks?\b|\bburning smell\b|\belectrical outlet\b/i, "MAINS_ELECTRICAL"],
];

// A swollen or damaged lithium battery is a fire risk: always locked, whatever the class.
const DAMAGED_BATTERY =
  /\b(swollen|bulging|puffy|punctured|leaking|hot) (lithium |li-?ion |phone |laptop )?batter(y|ies)\b|\bbatter(y|ies) (is |are )?(swollen|bulging|puffy|punctured|leaking|hot|smoking)\b/i;

export function classifyText(text: string): HazardClass | null {
  let worst: HazardClass | null = null;
  for (const [re, cls] of KEYWORDS) {
    if (re.test(text)) worst = worst ? stricter(worst, cls) : cls;
  }
  return worst;
}

export type Intent = {
  category: DeviceType;
  goal?: string; // e.g. "replace battery", "clean filter", "replace capacitor"
  action?: string; // e.g. "open battery bay", "open case"
};

// Goal-conditioned rules (R6): the same action is safe or locked depending on intent.
type IntentRule = { category: DeviceType | "*"; goal?: RegExp; action?: RegExp; cls: HazardClass };
const INTENT_RULES: IntentRule[] = [
  { category: "monitor", action: /open|remove (the )?back|case|panel/i, cls: "HIGH_VOLTAGE_CAPACITOR" },
  { category: "pc", action: /open (the )?(psu|power supply)/i, cls: "HIGH_VOLTAGE_CAPACITOR" },
  { category: "pc", action: /open (the )?case|reseat|ram|gpu/i, cls: "LOW_VOLTAGE_DC" },
  { category: "charger", action: /open|disassemble|case/i, cls: "HIGH_VOLTAGE_CAPACITOR" },
  { category: "washer", goal: /filter|drain|hose|door seal|detergent/i, cls: "WATER_LOW_RISK" },
  { category: "washer", action: /control board|motor|heater|wiring|back panel/i, cls: "MAINS_ELECTRICAL" },
  { category: "dishwasher", goal: /filter|spray arm|drain/i, cls: "WATER_LOW_RISK" },
  { category: "dishwasher", action: /control board|heater|wiring|pump wiring/i, cls: "MAINS_ELECTRICAL" },
  { category: "router", cls: "LOW_VOLTAGE_DC" },
  { category: "modem", cls: "LOW_VOLTAGE_DC" },
  { category: "bike", cls: "MECHANICAL" },
  { category: "other", goal: /replace (the )?batter/i, action: /battery (bay|cover|door)/i, cls: "LOW_VOLTAGE_DC" },
];

// Default class per category when no intent rule matches.
const CATEGORY_DEFAULT: Record<DeviceType, HazardClass> = {
  router: "LOW_VOLTAGE_DC",
  modem: "LOW_VOLTAGE_DC",
  washer: "WATER_LOW_RISK",
  dishwasher: "WATER_LOW_RISK",
  monitor: "LOW_VOLTAGE_DC",
  pc: "LOW_VOLTAGE_DC",
  bike: "MECHANICAL",
  charger: "LOW_VOLTAGE_DC",
  other: "UNKNOWN",
};

export function classifyIntent(intent: Intent): HazardClass {
  let worst: HazardClass | null = null;
  for (const r of INTENT_RULES) {
    if (r.category !== "*" && r.category !== intent.category) continue;
    if (r.goal && !r.goal.test(intent.goal ?? "")) continue;
    if (r.action && !r.action.test(intent.action ?? "")) continue;
    worst = worst ? stricter(worst, r.cls) : r.cls;
  }
  return worst ?? CATEGORY_DEFAULT[intent.category];
}

const CONFIRMATIONS: Partial<Record<HazardClass, string[]>> = {
  LOW_VOLTAGE_DC: ["The power adapter is unplugged from the wall before touching any connector."],
  BATTERY_LITHIUM: ["The battery is not swollen, hot, leaking or punctured."],
  WATER_LOW_RISK: [
    "The machine is unplugged.",
    "A towel or shallow tray is under the filter.",
    "Any water inside has cooled down.",
  ],
  MECHANICAL: ["The item is stable (bike on a stand or upside down).", "You have the tools listed."],
};

export type SafetyInput = {
  intent: Intent;
  texts: string[]; // user symptom text, model summary, step text…
  modelProposal?: HazardClass;
  extraLocked?: readonly string[]; // from Remote Config `hazard_locked_classes`
};

export type SafetyDecision =
  | { locked: false; hazardClass: HazardClass; confirmations: string[]; sources: string[] }
  | {
      locked: true;
      hazardClass: HazardClass;
      reason: string;
      emergency?: string;
      sources: string[];
    };

const REASONS: Record<string, string> = {
  MAINS_ELECTRICAL: "Mains electricity can cause fatal shocks and fires.",
  GAS: "Gas leaks can explode or poison. This is not a DIY repair.",
  HIGH_VOLTAGE_CAPACITOR: "Capacitors inside power supplies and screens hold a dangerous charge even when unplugged.",
  REFRIGERANT: "Sealed cooling systems are pressurised and need certified handling.",
  MICROWAVE_INTERNAL: "Microwave internals store lethal voltage after unplugging.",
  CRT: "CRT tubes hold high voltage and can implode.",
  UNKNOWN: "MendOS is not sure what kind of hazard this is. Please answer a few questions or ask a professional.",
  BATTERY_LITHIUM: "A damaged lithium battery can catch fire. Do not charge, press or puncture it.",
};

const GAS_EMERGENCY =
  "If you smell gas: leave the building, do not switch anything on or off, and call your gas emergency number from outside.";

/** The single entry point. Deterministic; the model's proposal can only make it stricter. */
export function evaluate(input: SafetyInput): SafetyDecision {
  const sources: string[] = [];
  let cls = classifyIntent(input.intent);
  sources.push(`intent:${cls}`);

  const joined = input.texts.join("\n");
  const kw = classifyText(joined);
  if (kw) {
    cls = stricter(cls, kw);
    sources.push(`keyword:${kw}`);
  }
  if (input.modelProposal) {
    cls = stricter(cls, input.modelProposal);
    sources.push(`model:${input.modelProposal}`);
  }

  const locked = new Set<string>([...CODE_LOCKED, ...(input.extraLocked ?? [])]);

  if (DAMAGED_BATTERY.test(joined)) {
    sources.push("keyword:DAMAGED_BATTERY");
    // Keep a known stricter class (e.g. mains); otherwise name the battery risk.
    const keep = cls !== "UNKNOWN" && RANK[cls] > RANK.BATTERY_LITHIUM;
    const hazardClass: HazardClass = keep ? cls : "BATTERY_LITHIUM";
    return { locked: true, hazardClass, reason: REASONS[hazardClass]!, sources };
  }

  if (locked.has(cls)) {
    return {
      locked: true,
      hazardClass: cls,
      reason: REASONS[cls] ?? "This repair needs a qualified professional.",
      ...(cls === "GAS" ? { emergency: GAS_EMERGENCY } : {}),
      sources,
    };
  }
  return { locked: false, hazardClass: cls, confirmations: CONFIRMATIONS[cls] ?? [], sources };
}

/** Steps are only ever released through this function, so locked classes render nothing. */
export function releasableSteps<T>(decision: SafetyDecision, steps: T[]): T[] {
  return decision.locked ? [] : steps;
}
