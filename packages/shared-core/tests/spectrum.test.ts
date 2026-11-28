import { describe, expect, it } from "vitest";
import { compareSpectra, normalizeBandEnergies } from "../src";

describe("R7 Listen Mode spectrum analysis", () => {
  it("normalizes band energies to unit L2 norm", () => {
    const bins = new Array(1024).fill(0);
    // Put energy in the 250-500 Hz band (binHz = 24000/1024 ≈ 23.4 Hz -> bins 11..21)
    for (let i = 11; i <= 21; i++) bins[i] = 10;
    const e = normalizeBandEnergies(bins, 48000);
    const norm = Math.sqrt(e.reduce((a, x) => a + x * x, 0));
    expect(norm).toBeCloseTo(1, 2);
    expect(e[2]).toBeGreaterThan(0.9);
  });

  it("reports normal when current matches baseline", () => {
    const base = [0.2, 0.5, 0.6, 0.4, 0.3, 0.2, 0.1, 0.05];
    const res = compareSpectra(base, [...base]);
    expect(res.verdict).toBe("normal");
    expect(res.cosineDistance).toBeLessThan(0.01);
  });

  it("detects significant high-frequency anomaly (e.g. failing bearing/fan)", () => {
    const base = [0.6, 0.6, 0.4, 0.2, 0.1, 0.05, 0.02, 0.01];
    const noisy = [0.1, 0.1, 0.1, 0.2, 0.3, 0.8, 0.4, 0.2];
    const res = compareSpectra(base, noisy);
    expect(res.verdict).toBe("significant_anomaly");
    expect(res.shiftedBand).toBe("high_whine");
  });
});
