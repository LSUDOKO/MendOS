import { describe, expect, it } from "vitest";
import routerJson from "../src/packs/starter/router.json";
import { RepairPack } from "../src/schemas/repairPack";
import { isComplete, start, status, transition } from "../src/procedure/fsm";

const pack = RepairPack.parse(routerJson);
const restart = pack.procedures.find((p) => p.id === "p_restart")!;
const step = (id: string) => restart.steps.find((s) => s.id === id)!;

describe("step state machine (R5)", () => {
  it("blocks steps until confirmations are accepted", () => {
    const s = start(restart, true);
    expect(status(restart, s, step("s1"), 0)).toBe("locked");
    const r = transition(restart, s, { type: "accept_confirmations" }, 0);
    expect(status(restart, r.state, step("s1"), 0)).toBe("ready");
  });

  it("guards prerequisites", () => {
    const s = start(restart, false);
    const r = transition(restart, s, { type: "complete", stepId: "s2" }, 0);
    expect(r.error).toMatch(/earlier steps/);
  });

  it("enforces wait times (power back only after 30 s)", () => {
    let s = start(restart, false);
    s = transition(restart, s, { type: "complete", stepId: "s1" }, 0).state;
    expect(transition(restart, s, { type: "complete", stepId: "s2" }, 10_000).error).toMatch(/Wait 20/);
    s = transition(restart, s, { type: "complete", stepId: "s2" }, 30_000).state;
    expect(status(restart, s, step("s2"), 30_000)).toBe("done");
  });

  it("asks for a photo only on flagged steps and asks the user on mismatch", () => {
    let s = start(restart, false);
    let t = 0;
    for (const id of ["s1", "s2", "s3"]) {
      t += 200_000;
      s = transition(restart, s, { type: "complete", stepId: id }, t).state;
    }
    expect(s.pendingVerify).toBeNull();
    s = transition(restart, s, { type: "complete", stepId: "s4" }, t).state;
    expect(s.pendingVerify).toBe("s4");
    const miss = transition(restart, s, { type: "verify_result", stepId: "s4", matches: false }, t);
    expect(miss.ask).toMatch(/Is that right/);
    expect(isComplete(restart, miss.state)).toBe(false);
    const ok = transition(restart, s, { type: "verify_result", stepId: "s4", matches: false, userOverride: true }, t);
    expect(isComplete(restart, ok.state)).toBe(true);
  });
});
