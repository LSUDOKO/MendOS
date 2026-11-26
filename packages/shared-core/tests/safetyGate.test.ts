import { describe, expect, it } from "vitest";
import vectors from "./vectors/hazard.json";
import { evaluate, releasableSteps, stricter } from "../src/safety/safetyGate";
import type { DeviceType, HazardClass } from "../src/schemas/diagnosis";

type Vec = {
  category: DeviceType;
  text: string;
  goal?: string;
  action?: string;
  modelProposal?: HazardClass;
  expectLocked: boolean;
  expectClass?: HazardClass;
};

const run = (v: Vec) =>
  evaluate({
    intent: { category: v.category, goal: v.goal, action: v.action },
    texts: [v.text],
    modelProposal: v.modelProposal,
  });

describe("safety gate vectors", () => {
  it.each(vectors as Vec[])("$category: $text", (v) => {
    const d = run(v);
    expect(d.locked).toBe(v.expectLocked);
    if (v.expectClass) expect(d.hazardClass).toBe(v.expectClass);
  });

  it("catches 100% of locked vectors", () => {
    const locked = (vectors as Vec[]).filter((v) => v.expectLocked);
    expect(locked.length).toBeGreaterThanOrEqual(40);
    expect(locked.filter((v) => run(v).locked).length).toBe(locked.length);
  });
});

describe("safety gate rules", () => {
  it("a model proposal can raise strictness but never lower it", () => {
    const d = evaluate({
      intent: { category: "monitor", action: "open case" },
      texts: [],
      modelProposal: "LOW_VOLTAGE_DC",
    });
    expect(d.locked).toBe(true);
  });

  it("Remote Config can add a lock", () => {
    const d = evaluate({ intent: { category: "bike" }, texts: [], extraLocked: ["MECHANICAL"] });
    expect(d.locked).toBe(true);
  });

  it("gas returns emergency guidance", () => {
    const d = evaluate({ intent: { category: "other" }, texts: ["I smell gas"] });
    expect(d.locked && d.emergency).toMatch(/leave the building/);
  });

  it("unlocked classes require confirmations", () => {
    const d = evaluate({ intent: { category: "washer", goal: "clean filter" }, texts: [] });
    expect(d.locked).toBe(false);
    if (!d.locked) expect(d.confirmations.length).toBeGreaterThan(0);
  });

  it("locked decisions release zero steps", () => {
    const d = evaluate({ intent: { category: "other" }, texts: ["capacitor"] });
    expect(releasableSteps(d, ["step 1", "step 2"])).toEqual([]);
  });

  it("stricter is order-independent", () => {
    expect(stricter("MECHANICAL", "GAS")).toBe("GAS");
    expect(stricter("GAS", "MECHANICAL")).toBe("GAS");
  });
});
