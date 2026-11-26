import { z } from "zod";

export const DEVICE_TYPES = [
  "router",
  "modem",
  "washer",
  "dishwasher",
  "monitor",
  "pc",
  "bike",
  "charger",
  "other",
] as const;

export const HAZARD_CLASSES = [
  "LOW_VOLTAGE_DC",
  "BATTERY_LITHIUM",
  "WATER_LOW_RISK",
  "MECHANICAL",
  "MAINS_ELECTRICAL",
  "GAS",
  "HIGH_VOLTAGE_CAPACITOR",
  "REFRIGERANT",
  "MICROWAVE_INTERNAL",
  "CRT",
  "UNKNOWN",
] as const;

export type DeviceType = (typeof DEVICE_TYPES)[number];
export type HazardClass = (typeof HAZARD_CLASSES)[number];

// Kept small on purpose: Android on-device output above ~256 tokens is discouraged.
export const DiagnosisCard = z.object({
  deviceType: z.enum(DEVICE_TYPES),
  component: z.string().max(80),
  symptomSummary: z.string().max(160),
  observations: z
    .array(z.object({ key: z.string().max(40), value: z.string().max(60) }))
    .max(8),
  hypotheses: z
    .array(
      z.object({
        faultId: z.string().max(40),
        probability: z.number().min(0).max(1),
      }),
    )
    .min(1)
    .max(5),
  hazardProposal: z.enum(HAZARD_CLASSES),
  confidence: z.enum(["low", "medium", "high"]),
  missingInfo: z.array(z.string().max(80)).max(4),
  healthyPossible: z.boolean(),
});

export type DiagnosisCard = z.infer<typeof DiagnosisCard>;

/** JSON Schema used both as on-device `responseConstraint` and cloud `responseSchema`. */
export function diagnosisJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(DiagnosisCard, { target: "draft-7" }) as Record<string, unknown>;
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

/** Parse raw model text (may be wrapped in a ```json fence) into a validated card. */
export function parseDiagnosis(raw: string): ParseResult<DiagnosisCard> {
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "not valid JSON" };
  }
  const parsed = DiagnosisCard.safeParse(json);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}
