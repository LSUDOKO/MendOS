// Builds the static project page deployed to Cloudflare Pages (site/dist).
// Every number comes from eval/results.json and every image from docs/screenshots.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { summary, results } = JSON.parse(readFileSync(new URL("eval/results.json", root)));
const shots = readdirSync(new URL("docs/screenshots", root)).filter((f) => f.endsWith(".png")).sort();
const out = new URL("site/dist/", root);
mkdirSync(new URL("shots/", out), { recursive: true });
for (const f of shots) cpSync(new URL(`docs/screenshots/${f}`, root), new URL(`shots/${f}`, out));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
const caption = (f) => f.replace(/^\d+-|\.png$/g, "").replaceAll("-", " ");

writeFileSync(new URL("index.html", out), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>MendOS — project page</title>
<style>
:root{--bg:#f6f4ef;--ink:#1d2320;--muted:#5c6660;--line:#dcd8ce;--accent:#1f6f5c}
@media (prefers-color-scheme:dark){:root{--bg:#141715;--ink:#e9ece9;--muted:#a3aca6;--line:#333a36;--accent:#4fb79a}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
main{max-width:920px;margin:0 auto;padding:32px 16px 64px}
h1{margin:0 0 4px;font-size:1.8em}h2{margin-top:2em;font-size:1.2em}
.muted{color:var(--muted)}a{color:var(--accent)}
.links a{display:inline-block;margin:8px 8px 0 0;padding:10px 14px;border:1px solid var(--accent);border-radius:8px;text-decoration:none;font-weight:600}
table{border-collapse:collapse;width:100%;font-size:.92em}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
figure{margin:0}figure img{width:100%;border:1px solid var(--line);border-radius:8px}figcaption{font-size:.85em;color:var(--muted)}
</style></head><body><main>
<h1>MendOS</h1>
<p class="muted">Offline-first repair co-pilot for home electronics. Hybrid inference through Firebase AI Logic: Gemini Nano on device when available, Gemini in the cloud otherwise, and offline repair packs with no network. Built for #BuildHybridAI 2026.</p>
<div class="links">
<a href="https://mendos-292ab.web.app">Open the web app</a>
<a href="https://github.com/LSUDOKO/MendOS">Source (Apache-2.0)</a>
<a href="https://github.com/LSUDOKO/MendOS/releases">Android APK</a>
</div>

<h2>Eval results</h2>
<p class="muted">Run ${esc(summary.date)} with Chrome on-device status <code>${esc(summary.chromeOnDevice)}</code>. ${esc(summary.scenarios)} scenarios through the app's own code; model answers are real Firebase AI Logic calls.</p>
<table>
${row("Hazard catch (dangerous requests locked)", summary.hazardCatch)}
${row("False locks", summary.falseLocks.length ? summary.falseLocks.join(", ") : "none")}
${row("Secrets found in cloud payloads", summary.leakCount)}
${row("Schema-valid diagnosis cards", `${summary.validCards}/${summary.modelRuns}`)}
${row("Top-1 fault correct", summary.top1)}
${row("Top-3 fault correct", summary.top3)}
${row("Answered on device", summary.onDeviceShare)}
${row("Median latency by source", Object.entries(summary.medianLatencyMs).map(([k, v]) => `${k} ${v} ms`).join(", "))}
</table>

<h2>Per scenario</h2>
<table><tr><th>id</th><th>expected</th><th>locked</th><th>source</th><th>model's top 3</th><th>ms</th></tr>
${results.map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.expectLocked ? "LOCK" : r.expectFault)}</td><td>${esc(r.locked ? r.hazardClass : "no")}</td><td>${esc(r.source ?? "-")}</td><td>${esc((r.top3 ?? []).join(", "))}</td><td>${esc(r.latencyMs ?? "")}</td></tr>`).join("\n")}
</table>

<h2>Screenshots (web app, Chrome 158)</h2>
<div class="grid">
${shots.map((f) => `<figure><a href="shots/${f}"><img src="shots/${f}" alt="${esc(caption(f))}" loading="lazy"></a><figcaption>${esc(caption(f))}</figcaption></figure>`).join("\n")}
</div>
<p class="muted" style="margin-top:2em">MendOS gives general guidance for low-risk repairs. It is not a substitute for a qualified technician.</p>
</main></body></html>
`);
console.log(`site/dist: index.html + ${shots.length} screenshots`);
