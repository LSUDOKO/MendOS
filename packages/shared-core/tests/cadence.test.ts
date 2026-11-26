import { describe, expect, it } from "vitest";
import vectors from "./vectors/cadence.json";
import { classifyCadence } from "../src/led/cadence";

describe("LED cadence classifier", () => {
  it.each(vectors)("$name → $expect", (v) => {
    expect(classifyCadence({ taps: v.taps, heldMs: (v as { heldMs?: number }).heldMs }).cadence).toBe(v.expect);
  });

  it("reports the blink rate", () => {
    const r = classifyCadence({ taps: [0, 1000, 2000, 3000] });
    expect(r.hz).toBe(1);
  });
});
