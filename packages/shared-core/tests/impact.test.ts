import { describe, expect, it } from "vitest";
import { impactTotals } from "../src/impact/ledger";
import { LedgerEntry, sourceFromSdk } from "../src/schemas/ledgerEntry";

describe("impact ledger (F11)", () => {
  it("only counts fixed repairs and subtracts part costs", () => {
    const t = impactTotals([
      { category: "router", fixed: true, replacementPriceUsd: [40, 150], partsCostUsd: 10 },
      { category: "washer", fixed: true },
      { category: "monitor", fixed: false, replacementPriceUsd: [100, 300] },
    ]);
    expect(t.repairsFixed).toBe(2);
    expect(t.savedUsd).toEqual([30, 140]);
    expect(t.kgAvoided).toBe(70.4);
    expect(t.label).toBe("estimate");
  });
});

describe("ledger entries", () => {
  it("accepts only real SDK source values", () => {
    expect(sourceFromSdk("ON_DEVICE")).toBe("ON_DEVICE");
    expect(sourceFromSdk("in_cloud")).toBe("IN_CLOUD");
    expect(() => sourceFromSdk(undefined)).toThrow();
  });

  it("validates a ledger row", () => {
    const row = {
      ts: "2026-11-26T00:00:00Z", feature: "diagnose", route: "hybrid", requestedMode: "PREFER_ON_DEVICE",
      inferenceSource: "OFFLINE_PACK", reason: "No internet", bytesKept: 10, bytesSent: 0, latencyMs: 3,
      schemaValid: null, uncertainty: null, model: null, platform: "web",
    };
    expect(LedgerEntry.parse(row).inferenceSource).toBe("OFFLINE_PACK");
    expect(LedgerEntry.safeParse({ ...row, inferenceSource: "NANO" }).success).toBe(false);
  });
});
