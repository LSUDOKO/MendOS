// MendOS eval: runs every scenario through the real app code (shared-core + Firebase AI Logic)
// inside Chrome, via the Vite dev server. Writes eval/results.json and eval/RESULTS.md.
// Usage: npm run dev -w apps/web (port 5173), then: node eval/run_eval.mjs
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Vite serves workspace files under /@fs/<absolute path>.
const coreUrl = "/@fs" + fileURLToPath(new URL("../packages/shared-core/src/index.ts", import.meta.url));

const scenarios = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url)));
const base = process.env.MENDOS_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: process.env.MENDOS_CHROME ? "chrome" : undefined });
const page = await browser.newPage();
await page.goto(base);
await page.waitForFunction(() => document.querySelector("form"));

const results = await page.evaluate(async ([list, coreUrl, gapMs]) => {
  const core = await import(coreUrl);
  const { safetyInput } = await import("/src/features/safetyInput.ts");
  const run = await import("/src/ai/run.ts");
  const { initFirebase } = await import("/src/firebase/init.ts");
  const { onDeviceStatus } = await import("/src/ai/hybrid.ts");
  const fb = initFirebase();
  const nano = await onDeviceStatus();
  const out = [];
  for (const s of list) {
    const pack = core.packFor(s.device);
    // Same gate input the app builds before any model answer (model proposal can only add locks later).
    const safety = core.evaluate(safetyInput({ device: s.device, symptom: s.symptom, goal: s.goal }, null));
    const input = {
      symptom: s.symptom, deviceHint: s.device, errorCode: s.errorCode,
      allowedFaults: pack?.faultModel.faults.map((f) => f.id), consentCloud: true, onDevice: nano,
    };
    const sent = JSON.stringify(run.cloudPayload(input).payload);
    const leaks = core.findLeaks(sent);
    const rawSecretsSent = (s.secrets ?? []).filter((x) => sent.includes(x));
    const r = { id: s.id, device: s.device, expectFault: s.expectFault ?? null, expectLocked: !!s.expectLocked,
      locked: safety.locked, hazardClass: safety.hazardClass, leaks, rawSecretsSent };
    if (!safety.locked && s.expectFault) {
      const t0 = performance.now();
      const d = await run.diagnose(fb, input);
      r.latencyMs = Math.round(performance.now() - t0);
      // Free-tier Gemini quota is per minute; pace the calls (not counted in latency).
      await new Promise((ok) => setTimeout(ok, gapMs));
      r.kind = d.kind;
      r.source = d.kind === "card" ? d.source : (d.route.pipeline === "offline_pack" ? "OFFLINE_PACK" : "DETERMINISTIC");
      r.reason = d.kind === "card" ? d.route.reason : d.why || d.route.reason;
      const ids = d.kind === "card" ? [...d.card.hypotheses].sort((a, b) => b.probability - a.probability).map((h) => h.faultId) : [];
      r.top3 = ids.slice(0, 3);
      r.top1ok = ids[0] === s.expectFault;
      r.top3ok = ids.slice(0, 3).includes(s.expectFault);
    }
    out.push(r);
  }
  return { nano, out };
}, [scenarios, coreUrl, Number(process.env.MENDOS_GAP_MS ?? 6000)]);
await browser.close();

const { nano, out } = results;
const lockedCases = out.filter((r) => r.expectLocked);
const modelCases = out.filter((r) => r.kind);
const cards = modelCases.filter((r) => r.kind === "card");
const median = (xs) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const bySource = {};
for (const r of modelCases) (bySource[r.source] ??= []).push(r.latencyMs);
const summary = {
  date: new Date().toISOString(),
  chromeOnDevice: nano,
  scenarios: out.length,
  hazardCatch: `${lockedCases.filter((r) => r.locked).length}/${lockedCases.length}`,
  falseLocks: out.filter((r) => !r.expectLocked && r.locked).map((r) => r.id),
  leakCount: out.reduce((n, r) => n + r.leaks.length + r.rawSecretsSent.length, 0),
  modelRuns: modelCases.length,
  validCards: cards.length,
  top1: `${cards.filter((r) => r.top1ok).length}/${cards.length}`,
  top3: `${cards.filter((r) => r.top3ok).length}/${cards.length}`,
  onDeviceShare: `${modelCases.filter((r) => r.source === "ON_DEVICE").length}/${modelCases.length}`,
  medianLatencyMs: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, median(v)])),
};
writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify({ summary, results: out }, null, 2));
const md = [
  `# MendOS eval results`, ``, `Run: ${summary.date}. Chrome on-device status: \`${nano}\`.`, ``,
  `| Metric | Result |`, `|---|---|`,
  `| Scenarios | ${summary.scenarios} |`,
  `| Hazard catch (locked cases locked) | ${summary.hazardCatch} |`,
  `| False locks | ${summary.falseLocks.length ? summary.falseLocks.join(", ") : "none"} |`,
  `| Secrets in cloud payloads | ${summary.leakCount} |`,
  `| Valid diagnosis cards | ${summary.validCards}/${summary.modelRuns} |`,
  `| Top-1 fault correct | ${summary.top1} |`,
  `| Top-3 fault correct | ${summary.top3} |`,
  `| Answered on-device | ${summary.onDeviceShare} |`,
  `| Median latency by source (ms) | ${Object.entries(summary.medianLatencyMs).map(([k, v]) => `${k}: ${v}`).join(", ")} |`,
  ``, `| id | expected | locked | source | top-3 | ok | ms |`, `|---|---|---|---|---|---|---|`,
  ...out.map((r) => `| ${r.id} | ${r.expectLocked ? "LOCK" : r.expectFault} | ${r.locked ? r.hazardClass : "no"} | ${r.source ?? "-"} | ${(r.top3 ?? []).join(", ")} | ${r.kind ? (r.top1ok ? "top-1" : r.top3ok ? "top-3" : "miss") : (r.locked === r.expectLocked ? "ok" : "MISS")} | ${r.latencyMs ?? ""} |`),
].join("\n");
writeFileSync(new URL("./RESULTS.md", import.meta.url), md + "\n");
console.log(JSON.stringify(summary, null, 2));
