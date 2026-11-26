import { z } from "zod";
import { DEVICE_TYPES, HAZARD_CLASSES } from "./diagnosis";
import { FaultModel } from "./faultModel";

export const ProcedureStep = z.object({
  id: z.string(),
  text: z.string(),
  requires: z.array(z.string()).default([]), // FSM guards: step ids that must be done first
  waitSec: z.number().nonnegative().optional(), // must wait this long after the previous step
  verify: z.enum(["none", "photo", "cadence"]).default("none"),
  expect: z.string().optional(), // expected state for verification, e.g. "WAN LED solid green"
});

export const Procedure = z.object({
  id: z.string(),
  faultId: z.string(),
  title: z.string(),
  hazardClass: z.enum(HAZARD_CLASSES),
  difficulty: z.number().int().min(1).max(5),
  minutes: z.number().positive(),
  tools: z.array(z.string()),
  steps: z.array(ProcedureStep).min(1),
});

export const RepairPack = z.object({
  packId: z.string(),
  version: z.number().int().positive(),
  title: z.string(),
  device: z.object({
    category: z.enum(DEVICE_TYPES),
    brand: z.string().default("generic"),
    modelPattern: z.string().default("*"),
  }),
  reviewStatus: z.enum(["hand_checked", "generated_unreviewed", "needs_sources"]),
  sources: z.array(z.object({ title: z.string(), url: z.string().url() })),
  disclaimer: z.string(),
  faultModel: FaultModel,
  ledTable: z.array(
    z.object({ led: z.string(), color: z.string(), cadence: z.string(), meaning: z.string(), faultHints: z.array(z.string()) }),
  ),
  errorCodes: z.array(z.object({ code: z.string(), meaning: z.string(), faultHints: z.array(z.string()) })),
  procedures: z.array(Procedure),
  parts: z.array(z.object({ name: z.string(), priceRangeUsd: z.tuple([z.number(), z.number()]).optional() })),
  replacementPriceUsd: z.tuple([z.number(), z.number()]).optional(),
});

export type RepairPack = z.infer<typeof RepairPack>;
export type Procedure = z.infer<typeof Procedure>;
export type ProcedureStep = z.infer<typeof ProcedureStep>;
