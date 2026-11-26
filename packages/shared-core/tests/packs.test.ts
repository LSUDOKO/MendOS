import { describe, expect, it } from "vitest";
import { STARTER_PACKS, lookupErrorCode, packFor } from "../src/packs";
import { evaluate } from "../src/safety/safetyGate";
import { nextStep } from "../src/diagnosis/nextBestCheck";

describe("starter packs", () => {
  it("ships four valid packs", () => {
    expect(STARTER_PACKS.map((p) => p.device.category).sort()).toEqual(["bike", "monitor", "router", "washer"]);
  });

  it.each(STARTER_PACKS)("$packId: every procedure targets a known fault", (pack) => {
    const ids = new Set(pack.faultModel.faults.map((f) => f.id));
    for (const p of pack.procedures) expect(ids.has(p.faultId)).toBe(true);
  });

  it.each(STARTER_PACKS)("$packId: step guards reference existing steps", (pack) => {
    for (const p of pack.procedures) {
      const steps = new Set(p.steps.map((s) => s.id));
      for (const s of p.steps) for (const r of s.requires) expect(steps.has(r)).toBe(true);
    }
  });

  it.each(STARTER_PACKS)("$packId: no procedure step trips the safety gate", (pack) => {
    for (const p of pack.procedures) {
      const d = evaluate({ intent: { category: pack.device.category }, texts: p.steps.map((s) => s.text) });
      expect(d.locked, `${p.id}`).toBe(false);
    }
  });

  it.each(STARTER_PACKS)("$packId: the engine can start a diagnosis", (pack) => {
    expect(["ask", "commit"]).toContain(nextStep(pack.faultModel, []).status);
  });

  it("finds washer error codes regardless of case", () => {
    const washer = packFor("washer")!;
    expect(lookupErrorCode(washer, "oe")?.faultHints).toContain("drain_filter");
    expect(lookupErrorCode(washer, "ZZ9")).toBeUndefined();
  });

  it("modems use the router pack", () => {
    expect(packFor("modem")?.packId).toBe("starter-router-generic");
  });
});
