import { z } from "zod";

export const INFERENCE_SOURCES = ["ON_DEVICE", "IN_CLOUD", "OFFLINE_PACK", "DETERMINISTIC"] as const;
export type InferenceSourceLabel = (typeof INFERENCE_SOURCES)[number];

/** One row per AI call (or AI-free decision). `inferenceSource` must come from the SDK when an SDK call ran. */
export const LedgerEntry = z.object({
  ts: z.string(),
  feature: z.string(),
  route: z.string(),
  requestedMode: z.string().nullable(),
  inferenceSource: z.enum(INFERENCE_SOURCES),
  reason: z.string(),
  bytesKept: z.number().int().nonnegative(),
  bytesSent: z.number().int().nonnegative(),
  latencyMs: z.number().nonnegative(),
  schemaValid: z.boolean().nullable(),
  uncertainty: z.number().min(0).max(1).nullable(),
  model: z.string().nullable(),
  platform: z.enum(["web", "android"]),
});
export type LedgerEntry = z.infer<typeof LedgerEntry>;

/** Maps the SDK's value; anything unexpected is rejected rather than guessed. */
export function sourceFromSdk(value: unknown): "ON_DEVICE" | "IN_CLOUD" {
  if (value === "ON_DEVICE" || value === "on_device") return "ON_DEVICE";
  if (value === "IN_CLOUD" || value === "in_cloud") return "IN_CLOUD";
  throw new Error(`Unexpected inferenceSource from SDK: ${String(value)}`);
}
