import { expect, test } from "@playwright/test";

// Skip the first-run intro so tests start on the app itself.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("mendos.intro", "1")); });

test("installable manifest and a service worker that reloads the app offline", async ({ page, context }) => {
  await page.goto("/");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "What needs fixing?" })).toBeVisible();

  // The offline pack still diagnoses with no network at all.
  await page.getByLabel("What is happening?").fill("No internet. The internet light is blinking amber.");
  await page.getByRole("button", { name: "Diagnose" }).click();
  await expect(page.getByRole("heading", { name: "Next check" })).toBeVisible();
  await expect(page.locator(".badge").first()).toHaveText(/OFFLINE PACK/);
});

test("production bundle carries no dev-only secrets", async ({ page }) => {
  await page.goto("/");
  const scripts = await page.locator("script[src]").evaluateAll((els) => els.map((e) => (e as HTMLScriptElement).src));
  for (const src of scripts) {
    const js = await (await page.request.get(src)).text();
    expect(js).not.toContain("VITE_APPCHECK_DEBUG");
  }
});
