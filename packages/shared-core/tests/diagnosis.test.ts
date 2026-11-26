import { describe, expect, it } from "vitest";
import { diagnosisJsonSchema, parseDiagnosis } from "../src/schemas/diagnosis";

const valid = {
  deviceType: "router",
  component: "WAN port",
  symptomSummary: "Internet LED blinks amber fast",
  observations: [{ key: "led_wan", value: "amber_fast_blink" }],
  hypotheses: [
    { faultId: "isp_outage", probability: 0.6 },
    { faultId: "wan_cable_loose", probability: 0.3 },
  ],
  hazardProposal: "LOW_VOLTAGE_DC",
  confidence: "medium",
  missingInfo: ["Does another device have internet?"],
  healthyPossible: false,
};

describe("parseDiagnosis", () => {
  it("accepts a valid card", () => {
    expect(parseDiagnosis(JSON.stringify(valid)).ok).toBe(true);
  });

  it("strips a markdown json fence", () => {
    const r = parseDiagnosis("```json\n" + JSON.stringify(valid) + "\n```");
    expect(r.ok).toBe(true);
  });

  it("rejects non-JSON", () => {
    expect(parseDiagnosis("The router is broken.")).toEqual({ ok: false, error: "not valid JSON" });
  });

  it("rejects unknown hazard classes", () => {
    const r = parseDiagnosis(JSON.stringify({ ...valid, hazardProposal: "SAFE" }));
    expect(r.ok).toBe(false);
  });

  it("rejects an empty hypothesis list", () => {
    expect(parseDiagnosis(JSON.stringify({ ...valid, hypotheses: [] })).ok).toBe(false);
  });
});

describe("diagnosisJsonSchema", () => {
  it("is an object schema listing every required field", () => {
    const s = diagnosisJsonSchema() as { type: string; required: string[] };
    expect(s.type).toBe("object");
    expect(s.required).toContain("hazardProposal");
    expect(s.required).toContain("hypotheses");
  });
});
