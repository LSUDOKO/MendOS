import { describe, expect, it } from "vitest";
import toy from "./vectors/faultModel.toy.json";
import { FaultModel } from "../src/schemas/faultModel";
import { entropy, expectedInfoGain, nextStep, posteriorAfter, prior, rankChecks } from "../src/diagnosis/nextBestCheck";

const model = FaultModel.parse(toy);
const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

describe("next-best-check engine", () => {
  it("normalises priors", () => {
    expect(sum(prior(model))).toBeCloseTo(1);
  });

  it("posterior sums to 1 after any observations", () => {
    const p = posteriorAfter(model, [
      { checkId: "power_led", result: "on" },
      { checkId: "wan_led", result: "amber" },
    ]);
    expect(sum(p)).toBeCloseTo(1);
    expect(Object.entries(p).sort((a, b) => b[1] - a[1])[0]![0]).toBe("isp");
  });

  it("a check with no information has zero gain", () => {
    const useless = model.checks.find((c) => c.id === "useless")!;
    expect(expectedInfoGain(model, prior(model), useless)).toBeCloseTo(0);
  });

  it("picks the cheap, informative LED check first, not the slow phone call", () => {
    const ranked = rankChecks(model, []);
    expect(ranked[0]!.check.id).toBe("wan_led");
    expect(ranked.map((r) => r.check.id)).not.toContain("useless");
  });

  it("does not repeat a check", () => {
    const ranked = rankChecks(model, [{ checkId: "wan_led", result: "off" }]);
    expect(ranked.map((r) => r.check.id)).not.toContain("wan_led");
  });

  it("commits when the top fault passes the threshold", () => {
    const s = nextStep(model, [{ checkId: "wan_led", result: "green" }]);
    expect(s.status).toBe("commit");
    if (s.status === "commit") expect(s.faultId).toBe("fine");
  });

  it("asks while uncertain and lists remaining possibilities", () => {
    const s = nextStep(model, [{ checkId: "wan_led", result: "off" }]);
    expect(s.status).toBe("ask");
    if (s.status === "ask") {
      expect(s.next.check.id).toBe("power_led");
      expect(s.remaining.map((r) => r.faultId)).toEqual(expect.arrayContaining(["power", "cable"]));
    }
  });

  it("entropy of a uniform 4-way distribution is 2 bits", () => {
    expect(entropy(prior(model))).toBeCloseTo(2);
  });

  it("rejects unknown results", () => {
    expect(() => posteriorAfter(model, [{ checkId: "wan_led", result: "purple" }])).toThrow();
  });
});
