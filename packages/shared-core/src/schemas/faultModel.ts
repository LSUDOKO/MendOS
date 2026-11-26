import { z } from "zod";

/** R1 fault model: faults with priors; checks with effort, risk and P(result | fault). */
export const FaultModel = z.object({
  faults: z
    .array(z.object({ id: z.string(), label: z.string(), prior: z.number().positive(), healthy: z.boolean().optional() }))
    .min(1),
  checks: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        phase: z.string().optional(),
        effortSec: z.number().nonnegative(),
        risk: z.number().min(0).max(1),
        results: z.array(z.string()).min(2),
        // Results that show this check's layer is healthy (R4 phase gates).
        clean: z.array(z.string()).optional(),
        // likelihoods[faultId][result] = P(result | fault); missing faults use a uniform distribution.
        likelihoods: z.record(z.string(), z.record(z.string(), z.number().min(0).max(1))),
      }),
    )
    .min(1),
});

export type FaultModel = z.infer<typeof FaultModel>;
export type Check = FaultModel["checks"][number];
