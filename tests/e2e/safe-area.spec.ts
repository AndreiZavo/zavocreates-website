import { test, expect } from "@playwright/test";

// iOS Safari draws the page under its bottom bar (Ruling R21). Chromium has no such bar, so these
// check only what the fix relies on; the look itself needs a real iPhone.

test("the page may use the whole screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
});

test("the iOS rules stretch the grain over the whole page and add no scroll height", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/pricing", "/privacy", "/missing-page"]) {
    await page.goto(path);
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    // Chromium skips the @supports block, so apply the shipped rules from it by hand.
    const rules = await page.evaluate(async () => {
      const found: string[] = [];
      for (const sheet of document.styleSheets) {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSSupportsRule && rule.conditionText.includes("touch-callout")) {
            for (const inner of rule.cssRules) found.push(inner.cssText);
          }
        }
      }
      return found.join("\n");
    });
    expect(rules, path).toContain(".noise");
    await page.addStyleTag({ content: rules });
    expect(await height(), path).toBe(before);
    const noise = await page.locator(".noise").evaluate((el) => ({
      position: getComputedStyle(el).position,
      height: Math.round(el.getBoundingClientRect().height),
    }));
    expect(noise, path).toEqual({ position: "absolute", height: before });
  }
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
