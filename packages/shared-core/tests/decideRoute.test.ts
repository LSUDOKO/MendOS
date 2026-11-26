import { describe, expect, it } from "vitest";
import vectors from "./vectors/router.json";
import { DEFAULT_ROUTER_CONFIG, decideRoute, type RouteCtx } from "../src/router/decideRoute";

describe("decideRoute vectors", () => {
  it.each(vectors)("$name", ({ ctx, expect: want }) => {
    const r = decideRoute(ctx as RouteCtx);
    expect(r.pipeline).toBe(want.pipeline);
    if ("mode" in want) expect("mode" in r && r.mode).toBe(want.mode);
    expect(r.reason.length).toBeGreaterThan(10);
  });
});

describe("decideRoute invariants", () => {
  const ctx = vectors[0]!.ctx as RouteCtx;

  it("the cloud kill switch behaves like being offline", () => {
    const r = decideRoute({ ...ctx, needsLive: false }, { ...DEFAULT_ROUTER_CONFIG, cloudKillSwitch: true });
    expect(r).toMatchObject({ pipeline: "hybrid", mode: "ONLY_ON_DEVICE" });
  });

  it("never routes a sensitive photo to a cloud pipeline", () => {
    for (const onDevice of ["available", "downloadable", "downloading", "unavailable"] as const) {
      for (const online of [true, false]) {
        const r = decideRoute({ ...ctx, needsLive: false, sensitivity: "raw_photo_sensitive", onDevice, online });
        expect(r.pipeline.startsWith("cloud")).toBe(false);
        if (r.pipeline === "hybrid") expect(r.mode).toBe("ONLY_ON_DEVICE");
      }
    }
  });

  it("threshold comes from config", () => {
    const r = decideRoute({ ...ctx, needsLive: false, uncertainty: 0.5 }, { ...DEFAULT_ROUTER_CONFIG, uncertaintyEscalateThreshold: 0.4 });
    expect(r).toMatchObject({ mode: "PREFER_IN_CLOUD" });
  });
});
