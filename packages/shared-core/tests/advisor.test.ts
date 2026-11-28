import { describe, expect, it } from "vitest";
import { adviseRepairOrReplace } from "../src";

describe("R9 Repair-or-Replace advisor", () => {
  it("recommends DIY when unlocked and part cost is low", () => {
    const r = adviseRepairOrReplace({ category: "washer", partCostUsd: [10, 25], minutes: 20, locked: false });
    expect(r.recommended).toBe("diy");
    expect(r.eWasteKg).toBeGreaterThan(10);
    expect(r.options.find((o) => o.id === "diy")?.available).toBe(true);
  });

  it("never recommends DIY when safety-locked", () => {
    const r = adviseRepairOrReplace({ category: "monitor", minutes: 30, locked: true });
    expect(r.recommended).not.toBe("diy");
    expect(r.options.find((o) => o.id === "diy")?.available).toBe(false);
  });
});
