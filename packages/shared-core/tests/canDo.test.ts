import { describe, expect, it } from "vitest";
import { computeCanDo } from "../src";

describe("R8 Can-Do meter", () => {
  it("returns pro_only with score 0 when safety-locked", () => {
    const r = computeCanDo({ difficulty: 1, minutes: 5, toolsRequired: 0, locked: true });
    expect(r.level).toBe("pro_only");
    expect(r.score).toBe(0);
  });

  it("scores easy tool-free fixes as high", () => {
    const r = computeCanDo({ difficulty: 1, minutes: 5, toolsRequired: 0, locked: false });
    expect(r.level).toBe("high");
    expect(r.score).toBeGreaterThanOrEqual(75);
  });

  it("penalizes missing tools and high difficulty", () => {
    const r = computeCanDo({ difficulty: 5, minutes: 60, toolsRequired: 3, toolsOwned: 0, locked: false });
    expect(r.level).toBe("challenging");
    expect(r.score).toBeLessThan(50);
  });
});
