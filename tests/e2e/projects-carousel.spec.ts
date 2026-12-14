/** Featured projects: a swipeable row with dots on phone (Ruling R20), the Framer grid from 810px. */
import { expect, test, type Page } from "@playwright/test";

const CARDS = 6;

/** Index of the marked dot, or -1 unless exactly one is marked. */
const activeDot = (page: Page): Promise<number> =>
  page.locator("[data-projects-dot]").evaluateAll((dots) => {
    const active = dots.flatMap((d, i) => (d.hasAttribute("data-active") ? [i] : []));
    return active.length === 1 ? active[0]! : -1;
  });

const pageOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Distance of each card's centre from the row's centre, in visual order. */
const offsets = (page: Page): Promise<number[]> =>
  page.locator(".galley").evaluate((row) => {
    const r = row.getBoundingClientRect();
    return [...row.querySelectorAll(".proj")]
      .map((c) => c.getBoundingClientRect())
      .map((b) => b.left + b.width / 2 - (r.left + r.width / 2))
      .sort((a, b) => a - b);
  });

for (const width of [320, 360, 390, 430]) {
  test(`at ${width}px every card snaps to the middle and its dot lights up`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const row = page.locator(".galley");
    await row.scrollIntoViewIfNeeded();
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    await expect(page.locator(".proj")).toHaveCount(CARDS);

    for (let i = 0; i < CARDS; i++) {
      // Land a little off the card: scroll-snap has to finish the move.
      const pitch = (await offsets(page))[1]! - (await offsets(page))[0]!;
      await row.evaluate((el, left) => el.scrollTo({ left, behavior: "instant" }), i * pitch + (i === 0 ? 0 : -30));
      await expect.poll(async () => Math.abs((await offsets(page))[i]!)).toBeLessThanOrEqual(1);
      await expect.poll(() => activeDot(page)).toBe(i);
      // The middle card is the one on top of the stack.
      const stack = await page.locator(".proj").evaluateAll((cards) => cards.map((c) => getComputedStyle(c).zIndex));
      expect(stack).toEqual(stack.map((_, n) => (n === i ? "1" : "0")));
    }
  });
}

test("at 390px the next card peeks in from under the first one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const first = await page.locator(".proj--smash").boundingBox();
  const next = await page.locator(".proj--life").boundingBox();
  expect(next!.x).toBeLessThan(390 - 30);
  expect(next!.x).toBeGreaterThan(390 / 2);
  expect(next!.x).toBeLessThan(first!.x + first!.width);
});

test("on a phone held sideways each card fits and has its own dot", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 390 });
  await page.goto("/");
  expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
  expect((await page.locator(".proj").first().boundingBox())!.height).toBeLessThan(390);
  for (let i = 0; i < CARDS; i++) {
    await page.locator(".proj").nth(i).evaluate((el) => el.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" }));
    await expect.poll(() => activeDot(page)).toBe(i);
  }
});

test("keyboard focus brings each card to the middle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.locator(".proj").first().focus();
  for (let i = 0; i < CARDS; i++) {
    if (i > 0) await page.keyboard.press("Tab");
    await expect(page.locator(".proj").nth(i)).toBeFocused();
    await expect.poll(async () => Math.abs((await offsets(page))[i]!)).toBeLessThanOrEqual(1);
    await expect.poll(() => activeDot(page)).toBe(i);
  }
});

test("all covers load once the row is near, before they are swiped to", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const covers = page.locator(".proj__img");
  const all = (check: "eager" | "loaded"): Promise<number> =>
    covers.evaluateAll(
      (imgs, c) => (imgs as HTMLImageElement[]).filter((i) => (c === "eager" ? i.loading === "eager" : i.naturalWidth > 0)).length,
      check,
    );
  // At the top of the page the covers are left to the browser's lazy loading.
  expect(await all("eager")).toBe(0);
  await page.locator("#projects").scrollIntoViewIfNeeded();
  await expect.poll(() => all("eager")).toBe(CARDS);
  await expect.poll(() => all("loaded")).toBe(CARDS);
});

for (const width of [810, 1200]) {
  test(`at ${width}px the grid does not scroll and has no dots`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".galley-dots")).toBeHidden();
    await expect(page.locator(".galley")).toHaveCSS("display", "grid");
    await expect(page.locator(".galley")).toHaveCSS("overflow-x", "visible");
    for (const card of await page.locator(".proj").all()) await expect(card).toBeVisible();
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });

  test("the row still holds all six cards and the dots are hidden", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".proj")).toHaveCount(CARDS);
    await expect(page.locator(".galley")).toHaveCSS("overflow-x", "auto");
    await expect(page.locator(".galley-dots")).toBeHidden();
  });
});
