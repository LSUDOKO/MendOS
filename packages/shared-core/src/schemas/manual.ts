import { z } from "zod";

/** Troubleshooting table extracted from a service manual (cloud, schema-constrained). */
export const ManualExtract = z.object({
  summary: z.string().max(600),
  errorCodes: z.array(z.object({ code: z.string().max(20), meaning: z.string().max(200) })).max(20),
  parts: z.array(z.string().max(80)).max(12),
  checks: z.array(z.string().max(200)).max(12),
});
export type ManualExtract = z.infer<typeof ManualExtract>;

export function manualJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(ManualExtract, { target: "draft-7" }) as Record<string, unknown>;
}
