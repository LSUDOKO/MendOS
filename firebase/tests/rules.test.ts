import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-mendos",
    firestore: { rules: readFileSync("firebase/firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () => env.authenticatedContext("alice").firestore();
const bob = () => env.authenticatedContext("bob").firestore();
const repair = { platform: "web", symptomSummary: "Internet light blinks amber", outcome: "fixed" };

describe("firestore rules", () => {
  it("owner can write and read their repairs", async () => {
    await assertSucceeds(setDoc(doc(alice(), "users/alice/repairs/r1"), repair));
    await assertSucceeds(getDoc(doc(alice(), "users/alice/repairs/r1")));
  });

  it("other users cannot read or write someone else's data", async () => {
    await assertFails(setDoc(doc(bob(), "users/alice/repairs/r1"), repair));
    await assertFails(getDoc(doc(bob(), "users/alice/repairs/r1")));
  });

  it("signed-out users get nothing", async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "packs/starter-router-generic")));
  });

  it("rejects a MAC address in free text", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice/repairs/r2"), { ...repair, notes: "MAC 00:1A:2B:3C:4D:5E" }));
  });

  it("rejects a Wi-Fi key in free text", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice/repairs/r3"), { ...repair, symptomSummary: "wifi key: hunter22" }));
  });

  it("rejects a MAC address on a later line of free text", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice/repairs/r4"), { ...repair, notes: "router label\nMAC 00:1A:2B:3C:4D:5E" }));
  });

  it("rejects fields outside the allowlist", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice/repairs/r5"), { ...repair, extra: "anything" }));
  });

  it("rejects secret field names", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice/assets/a1"), { category: "router", serial: "ABC123" }));
  });

  it("allows a clean asset", async () => {
    await assertSucceeds(setDoc(doc(alice(), "users/alice/assets/a1"), { category: "router", brand: "TP-Link", model: "Archer C6" }));
  });

  it("starter packs are read-only", async () => {
    await assertSucceeds(getDoc(doc(alice(), "packs/starter-router-generic")));
    await assertFails(setDoc(doc(alice(), "packs/starter-router-generic"), { x: 1 }));
  });
});
