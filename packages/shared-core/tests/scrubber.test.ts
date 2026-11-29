import { describe, expect, it } from "vitest";
import vectors from "./vectors/scrubber.json";
import { buildTrustReceipt, findLeaks, scrub, scrubDeep } from "../src/privacy/scrubber";

describe("scrubber leak vectors", () => {
  it.each(vectors.leak)("$text", ({ text, secrets }) => {
    const out = scrub(text).text;
    for (const s of secrets) expect(out.toLowerCase()).not.toContain(s.toLowerCase());
  });

  it("has at least 60 vectors and 0 leaks", () => {
    expect(vectors.leak.length).toBeGreaterThanOrEqual(60);
    const leaks = vectors.leak.filter(({ text, secrets }) =>
      secrets.some((s) => scrub(text).text.toLowerCase().includes(s.toLowerCase())),
    );
    expect(leaks).toEqual([]);
  });

  it.each(vectors.safe)("keeps useful detail: $text", ({ text, mustKeep }) => {
    expect(scrub(text).text).toContain(mustKeep);
  });
});

describe("scrubber behaviour", () => {
  it("numbers repeated MACs consistently", () => {
    const r = scrub("AA:BB:CC:DD:EE:FF then aa:bb:cc:dd:ee:ff then 11:22:33:44:55:66");
    expect(r.text).toBe("[MAC_1] then [MAC_1] then [MAC_2]");
  });

  it("is idempotent", () => {
    const once = scrub("Wi-Fi Key: abcd1234 MAC 00:11:22:33:44:55").text;
    expect(scrub(once).text).toBe(once);
  });

  it("scrubs nested payloads", () => {
    const { value, findings } = scrubDeep({ a: ["psk=secretsecret"], b: { c: "ip 10.0.0.2" } });
    expect(JSON.stringify(value)).not.toMatch(/secretsecret|10\.0\.0\.2/);
    expect(findings.length).toBe(2);
  });

  it("findLeaks reports nothing on a scrubbed payload", () => {
    const payload = scrub(vectors.leak.map((v) => v.text).join("\n")).text;
    expect(findLeaks(payload)).toEqual([]);
  });

  it("builds a trust receipt with byte counts", () => {
    const { value, findings } = scrubDeep({ note: "Wi-Fi Key: abcd1234" });
    const r = buildTrustReceipt({
      payload: value,
      findings,
      localOnlyItems: [{ label: "Original photo (router label)", bytes: 2048 }],
      now: new Date("2026-11-26T00:00:00Z"),
    });
    expect(r.keptOnDevice[0]).toBe("Original photo (router label)");
    expect(r.keptOnDevice.join(" ")).toContain("[WIFI_KEY]");
    expect(r.bytesKept).toBe(2048);
    expect(r.bytesSent).toBe(JSON.stringify(value).length);
  });

  it("counts a sent photo in bytesSent", () => {
    const r = buildTrustReceipt({ payload: { photo: true }, findings: [], localOnlyItems: [], attachments: [{ label: "Photo (redacted)", bytes: 5000 }] });
    expect(r.attachments).toEqual([{ label: "Photo (redacted)", bytes: 5000 }]);
    expect(r.bytesSent).toBe(JSON.stringify({ photo: true }).length + 5000);
  });
});
