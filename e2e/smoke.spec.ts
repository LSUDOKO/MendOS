import { expect, test } from "@playwright/test";

// Skip the first-run intro so tests start on the app itself.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("mendos.intro", "1")); });

test("router scenario offline: pack diagnosis without any AI call", async ({ page, context }) => {
  await page.goto("/#/judges");
  await page.getByRole("button", { name: "Load scenario" }).first().click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Diagnose" }).click();
  await expect(page.getByText("Next check")).toBeVisible();
  await expect(page.locator(".badge").first()).toHaveText(/OFFLINE PACK/);
  await page.getByRole("button", { name: "on", exact: true }).click();
  await expect(page.getByText("Checking layer: link")).toBeVisible();
});

test("locked hazard shows no steps", async ({ page }) => {
  await page.goto("/#/judges");
  await page.getByRole("button", { name: "Load scenario" }).nth(3).click();
  await page.getByRole("button", { name: "Diagnose" }).click();
  const send = page.getByRole("button", { name: "Send" });
  if (await send.isVisible().catch(() => false)) await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Stop — call a qualified professional")).toBeVisible();
  await expect(page.locator(".steps")).toHaveCount(0);
});

test("privacy: Trust Receipt masks the Wi-Fi key and MAC", async ({ page }) => {
  await page.goto("/#/judges");
  await page.getByRole("button", { name: "Load scenario" }).nth(4).click();
  await page.getByRole("button", { name: "Diagnose" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const sent = await dialog.locator("pre").innerText();
  expect(sent).not.toContain("s3cretPass99");
  expect(sent).not.toContain("00:1A:2B:3C:4D:5E");
  expect(sent).toContain("[WIFI_KEY]");
});

test("LED tapper: tapping the pad gives a reading and does not submit the form", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Wi-Fi or internet/ }).click();
  await page.locator("textarea").first().fill("The internet light keeps blinking.");
  await page.getByText("Blinking light? Tap the rhythm").click();
  const pad = page.getByRole("button", { name: "Tap along with the LED" });
  for (let i = 0; i < 10; i++) { await pad.click(); await page.waitForTimeout(230); }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/No reading yet/)).toHaveCount(0, { timeout: 6000 });
});

test("cloud path: real Firebase AI Logic call records IN_CLOUD", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/#/judges");
  await page.getByRole("button", { name: "Load scenario" }).first().click();
  await page.getByRole("button", { name: "Diagnose" }).click();
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Next check").or(page.getByText("Most likely"))).toBeVisible({ timeout: 60_000 });
  const badge = await page.locator(".badge").first().innerText();
  console.log("badge:", badge, "errors:", errors.slice(0, 3));
  await page.getByRole("button", { name: "How answers were made" }).click();
  console.log("ledger:", (await page.locator(".drawer tbody tr").first().innerText()).replace(/\s+/g, " "));
  expect(badge).toMatch(/CLOUD/);
});

test("history shows logged repairs and the savings estimate", async ({ page }) => {
  await page.goto("/#/history");
  await expect(page.getByText("No repairs logged yet.")).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem("mendos.repairs.local.v1", JSON.stringify([{
      id: "t1", category: "washer", faultId: "drain_filter", faultLabel: "Drain filter blocked",
      symptomSummary: "OE error", outcome: "fixed", replacementPriceUsd: [400, 700],
      platform: "web", createdAt: Date.now(), synced: false,
    }]));
    dispatchEvent(new Event("mendos-repairs"));
  });
  await expect(page.getByRole("heading", { name: "Drain filter blocked" })).toBeVisible();
  await expect(page.getByText("$400–$700")).toBeVisible();
});

test("washer OE: checks, confirmations, guided steps, then logged to history", async ({ page }) => {
  await page.goto("/#/judges");
  await page.getByRole("button", { name: "Load scenario" }).nth(2).click();
  await page.getByRole("button", { name: "Diagnose" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  const next = page.locator(".panel", { has: page.getByRole("heading", { name: "Next check" }) });
  for (let i = 0; i < 10 && !(await page.getByText(/Most likely:|Best guess/).count()); i++) {
    await next.locator(".answers button").first().click();
  }
  await expect(page.getByText(/Most likely:|Best guess/)).toBeVisible();
  // Fake timers only from here on, so sign-in and Firestore keep real time; steps with waits fast-forward.
  await page.clock.install();
  for (const box of await page.locator(".check input").all()) await box.check();
  await page.getByRole("button", { name: /show the steps/ }).click();
  for (let i = 0; i < 30 && !(await page.getByText("Fixed ✓").count()); i++) {
    await page.clock.fastForward(60_000);
    const b = page.getByRole("button", { name: /^(Done|Yes)$/ }).first();
    if (await b.isVisible().catch(() => false)) await b.click();
  }
  // F9: the steps end with an optional fix check; confirm it by hand so the repair is logged.
  await page.getByRole("button", { name: "Yes, it's fixed ✓" }).click();
  await page.clock.resume();
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "Repair history" })).toBeVisible();
  await expect(page.locator("main h2").first()).toBeVisible();
  await expect(page.getByText("No repairs logged yet.")).toHaveCount(0);
  // When signed in, the row must reach the server (Firestore acks the write and the rules accept it).
  if (await page.getByText("Synced with Firestore").count()) {
    await expect(page.getByText(/· synced$/).first()).toBeVisible({ timeout: 30_000 });
  }
});
