import { describe, expect, it } from "vitest";
import { gateCompiledPack, repairPackJsonSchema, STARTER_PACKS, ManualExtract, manualJsonSchema } from "../src";

const base = structuredClone(STARTER_PACKS.find((p) => p.device.category === "monitor")!);

describe("gateCompiledPack", () => {
  it("drops procedures the safety gate locks and forces unreviewed provenance", () => {
    const raw = {
      ...base,
      reviewStatus: "hand_checked",
      sources: [{ title: "made up", url: "https://example.com/fake" }],
      procedures: [
        ...base.procedures,
        { ...base.procedures[0]!, id: "psu", title: "Replace the power supply capacitor", hazardClass: "HIGH_VOLTAGE_CAPACITOR",
          steps: [{ id: "s1", text: "Open the case and desolder the big capacitor on the power board." }] },
      ],
    };
    const r = gateCompiledPack(raw, { sources: [] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dropped).toEqual(["Replace the power supply capacitor"]);
    expect(r.pack.procedures.some((p) => p.id === "psu")).toBe(false);
    expect(r.pack.reviewStatus).toBe("needs_sources");
    expect(r.pack.sources).toEqual([]);
  });

  it("keeps grounded sources only and marks the pack unreviewed", () => {
    const r = gateCompiledPack({ ...base, reviewStatus: "hand_checked" }, { sources: [{ title: "LG", url: "https://www.lg.com/x" }] });
    expect(r.ok && r.pack.reviewStatus).toBe("generated_unreviewed");
    expect(r.ok && r.pack.sources).toEqual([{ title: "LG", url: "https://www.lg.com/x" }]);
  });

  it("drops procedures that point at a fault the pack does not have", () => {
    const r = gateCompiledPack({ ...base, procedures: [{ ...base.procedures[0]!, id: "orphan", faultId: "no_such_fault" }] }, { sources: [] });
    expect(r.ok && r.pack.procedures).toEqual([]);
  });

  it("rejects output that does not match the schema", () => {
    expect(gateCompiledPack({ packId: "x" }, { sources: [] }).ok).toBe(false);
  });

  it("exports JSON Schemas for responseJsonSchema", () => {
    const js = JSON.stringify(repairPackJsonSchema());
    expect(repairPackJsonSchema().type).toBe("object");
    expect(js).not.toContain("prefixItems");
    expect(js).not.toContain('"items":false');
    expect(manualJsonSchema().type).toBe("object");
    expect(ManualExtract.safeParse({ summary: "s", errorCodes: [], parts: [], checks: [] }).success).toBe(true);
  });
});
