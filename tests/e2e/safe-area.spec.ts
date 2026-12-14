import { test, expect } from "@playwright/test";

// iOS Safari draws the page under its bottom bar (Ruling R21). Chromium has no such bar, so these
// check only what the fix relies on; the look itself needs a real iPhone.

test("the page may use the whole screen and the grain reaches past its bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  const noise = await page.locator(".noise").boundingBox();
  expect(noise?.y).toBe(0);
  expect(noise?.height).toBeGreaterThan(844);
});

test("the grain adds no scroll height", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/privacy");
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  const before = await height();
  await page.addStyleTag({ content: ".noise { display: none }" });
  expect(await height()).toBe(before);
});

test("in landscape the content stays clear of the camera cut-out", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: 59, right: 59, bottom: 21 } });
  for (const path of ["/", "/pricing", "/privacy"]) {
    await page.goto(path);
    const box = await page.locator("main").first().boundingBox();
    expect(box?.x, path).toBe(59);
    expect(box?.width, path).toBe(844 - 2 * 59);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(844);
    await expect(page.locator(".footer"), path).toHaveCSS("padding-bottom", "21px");
  }
});
