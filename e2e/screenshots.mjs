// Captures real screenshots of the running web app for the README (docs/screenshots/).
// Usage: npm run dev -w apps/web, then node e2e/screenshots.mjs
import { chromium } from "@playwright/test";

const base = process.env.MENDOS_URL ?? "http://localhost:5173";
const out = (n) => `docs/screenshots/${n}.png`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => localStorage.setItem("mendos.intro", "1"));
const p = await ctx.newPage();
const load = async (i) => {
  await p.goto(`${base}/#/judges`);
  await p.getByRole("button", { name: "Load scenario" }).nth(i).click();
};

// 1. Router, offline: offline pack + next-best check.
await load(0);
await ctx.setOffline(true);
await p.getByRole("button", { name: "Diagnose" }).click();
await p.getByRole("heading", { name: "Next check" }).waitFor();
await p.getByRole("button", { name: "on", exact: true }).click();
await p.screenshot({ path: out("01-router-offline-next-check"), fullPage: true });
await ctx.setOffline(false);

// 2. Privacy: Trust Receipt with masked Wi-Fi key and MAC.
await load(4);
await p.getByRole("button", { name: "Diagnose" }).click();
await p.getByRole("dialog").waitFor();
await p.screenshot({ path: out("02-trust-receipt"), fullPage: true });

// 3. Real cloud answer via Firebase AI Logic, then the Routing Ledger.
await p.getByRole("dialog").getByRole("button", { name: "Send" }).click();
await p.getByText("Next check").or(p.getByText(/Most likely|Stop/)).first().waitFor({ timeout: 90_000 });
await p.screenshot({ path: out("03-cloud-diagnosis"), fullPage: true });
await p.getByRole("button", { name: "How answers were made" }).click();
await p.locator(".drawer").waitFor();
await p.screenshot({ path: out("04-routing-ledger") });
await p.getByRole("button", { name: "Close ledger" }).click();

// 4. Safety lock.
await load(3);
await p.getByRole("button", { name: "Diagnose" }).click();
const dlg = p.getByRole("dialog");
if (await dlg.isVisible().catch(() => false)) await dlg.getByRole("button", { name: "Cancel" }).click();
await p.getByRole("heading", { name: /Stop/ }).waitFor();
await p.screenshot({ path: out("05-safety-lock"), fullPage: true });

// 5. Washer: guided steps with confirmations.
await load(2);
await p.getByRole("button", { name: "Diagnose" }).click();
await p.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
const next = p.locator(".panel", { has: p.getByRole("heading", { name: "Next check" }) });
for (let i = 0; i < 10 && !(await p.getByText(/Most likely:|Best guess/).count()); i++) await next.locator(".answers button").first().click();
for (const box of await p.locator(".check input").all()) await box.check();
await p.getByRole("button", { name: /show the steps/ }).click();
await p.screenshot({ path: out("06-guided-steps"), fullPage: true });

// 6. History (synced from Firestore).
await p.getByRole("button", { name: "History" }).click();
await p.getByRole("heading", { name: "Repair history" }).waitFor();
await p.waitForTimeout(2000);
await p.screenshot({ path: out("07-history"), fullPage: true });
await b.close();
console.log("saved docs/screenshots/*.png");
