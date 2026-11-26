import { describe, expect, it } from "vitest";
import { escalationFor, measureUncertainty } from "../src/diagnosis/uncertainty";
import type { DiagnosisCard } from "../src/schemas/diagnosis";

const card = (top: string): DiagnosisCard => ({
  deviceType: "router",
  component: "router",
  symptomSummary: "x",
  observations: [],
  hypotheses: [{ faultId: top, probability: 0.7 }, { faultId: "other", probability: 0.3 }],
  hazardProposal: "LOW_VOLTAGE_DC",
  confidence: "medium",
  missingInfo: [],
  healthyPossible: false,
});

const opts = { threshold: 0.6, online: true, consent: true, alreadyAskedMore: false };

describe("uncertainty (R2)", () => {
  it("is 0 when all samples agree and match the posterior", () => {
    const u = measureUncertainty({ samples: [card("isp"), card("isp"), card("isp")], posteriorTop: "isp" });
    expect(u.score).toBe(0);
    expect(escalationFor(u, opts)).toBe("deliver");
  });

  it("is high when every sample disagrees", () => {
    const u = measureUncertainty({ samples: [card("isp"), card("cable"), card("power")] });
    expect(u.topEntropy).toBe(1);
    expect(escalationFor(u, opts)).toBe("escalate_cloud");
    expect(escalationFor(u, { ...opts, online: false })).toBe("defer_to_pro");
  });

  it("counts invalid samples as doubt", () => {
    const u = measureUncertainty({ samples: [card("isp"), null, null] });
    expect(u.validRate).toBeCloseTo(1 / 3);
    expect(u.score).toBeGreaterThan(0.1);
  });

  it("all invalid → maximum uncertainty", () => {
    expect(measureUncertainty({ samples: [null, null] }).score).toBe(1);
  });

  it("medium uncertainty asks one more check first", () => {
    const u = measureUncertainty({ samples: [card("isp"), card("isp"), card("cable")] });
    expect(escalationFor(u, opts)).toBe("ask_more");
    expect(escalationFor(u, { ...opts, alreadyAskedMore: true })).toBe("deliver");
  });

  it("disagreeing with the posterior raises the score", () => {
    const a = measureUncertainty({ samples: [card("isp"), card("isp")], posteriorTop: "isp" });
    const b = measureUncertainty({ samples: [card("isp"), card("isp")], posteriorTop: "cable" });
    expect(b.score).toBeGreaterThan(a.score);
  });
});
