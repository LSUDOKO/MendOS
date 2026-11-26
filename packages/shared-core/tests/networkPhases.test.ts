import { describe, expect, it } from "vitest";
import routerJson from "../src/packs/starter/router.json";
import { RepairPack } from "../src/schemas/repairPack";
import { currentPhase, nextNetworkStep } from "../src/diagnosis/networkPhases";
import type { Observation } from "../src/diagnosis/nextBestCheck";

const pack = RepairPack.parse(routerJson);
const model = pack.faultModel;

describe("network phase gates (R4)", () => {
  it("starts at the power layer", () => {
    expect(currentPhase(model, [])).toBe("power");
    expect(nextNetworkStep(model, []).status).toBe("ask");
  });

  it("moves to the link layer once power is clean", () => {
    const obs: Observation[] = [{ checkId: "power_led", result: "on" }];
    expect(currentPhase(model, obs)).toBe("link");
  });

  it("amber WAN light with power on leads to WAN-layer checks", () => {
    const obs: Observation[] = [
      { checkId: "power_led", result: "on" },
      { checkId: "wan_port", result: "yes" },
      { checkId: "wan_led", result: "amber_or_red" },
    ];
    const s = nextNetworkStep(model, obs);
    expect(s.phase).toBe("wan");
    if (s.status === "ask") expect(s.next.check.phase).toBe("wan");
  });

  it("commits to the ISP outage when the provider confirms it", () => {
    const s = nextNetworkStep(model, [
      { checkId: "power_led", result: "on" },
      { checkId: "wan_port", result: "yes" },
      { checkId: "wan_led", result: "amber_or_red" },
      { checkId: "isp_status", result: "outage" },
    ]);
    expect(s.status).toBe("commit");
    if (s.status === "commit") expect(s.faultId).toBe("isp_outage");
  });

  it("'It's actually fine' (R3): other devices work and the WAN light is green", () => {
    const s = nextNetworkStep(model, [
      { checkId: "power_led", result: "on" },
      { checkId: "other_devices", result: "yes" },
      { checkId: "wan_port", result: "yes" },
      { checkId: "wan_led", result: "green" },
    ]);
    // Not enough yet: it keeps proving the symptom on the next layers instead of guessing.
    expect(s.status).toBe("ask");
    const done = nextNetworkStep(model, [
      { checkId: "power_led", result: "on" },
      { checkId: "other_devices", result: "yes" },
      { checkId: "wan_port", result: "yes" },
      { checkId: "wan_led", result: "green" },
      { checkId: "got_ip", result: "yes" },
      { checkId: "wifi_list", result: "yes" },
    ]);
    expect(done.status).toBe("commit");
    if (done.status === "commit") expect(done.faultId).toBe("client_only");
  });

  it("no power commits immediately to the power fault", () => {
    const s = nextNetworkStep(model, [{ checkId: "power_led", result: "off" }]);
    expect(s.status).toBe("commit");
    if (s.status === "commit") expect(s.faultId).toBe("power");
  });
});
