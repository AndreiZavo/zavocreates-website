/**
 * Phone carousel of the featured projects (src/components/FeaturedProjects.astro, Ruling R20).
 *
 * Swiping and snapping are plain CSS scroll-snap and work without this script. It only:
 * - stacks the cards by how close they are to the middle and marks the middle one's dot;
 * - parts two cards while they trade places in the stack and dims the ones behind ("home.projects.swap" in
 *   content/motion.json; not under reduced motion, where the cards do not overlap);
 * - centres a card that gets keyboard focus (browsers leave it alone if a sliver already shows);
 * - loads all covers once the carousel is within one viewport of the screen. The browser's own lazy
 *   loading would wait until a card is swiped into view and show it blank first.
 */
import type { Effect } from "../content/schema";
import { stackLevels, swapOffset } from "../motion/stackSwap";

const SWAP_EFFECT = "home.projects.swap";
const LOAD_AHEAD = "100% 0px";

function swapEffect(): Extract<Effect, { kind: "stackSwap" }> | undefined {
  const config = document.getElementById("motion-config")?.textContent;
  if (!config) return undefined;
  const effect = (JSON.parse(config) as Record<string, Effect>)[SWAP_EFFECT];
  return effect?.kind === "stackSwap" ? effect : undefined;
}

function enhance(carousel: HTMLElement, dots: HTMLElement[]): void {
  const cards = [...carousel.querySelectorAll<HTMLElement>(".proj")];
  /** scrollLeft that centres the card, as far as the row can scroll. */
  const restOf = (card: HTMLElement): number => {
    const max = Math.max(0, carousel.scrollWidth - carousel.clientWidth);
    return Math.min(max, Math.max(0, card.offsetLeft + card.offsetWidth / 2 - carousel.clientWidth / 2));
  };

  const effect = swapEffect();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /** Cards from left to right; measured on resize only, not while scrolling. */
  let row: { card: HTMLElement; face: HTMLElement | null; left: number; width: number; tilt: number }[] = [];
  let frame = 0;
  const update = (): void => {
    frame = 0;
    // Distance between two resting positions; 0 in the tablet and desktop grid, which does not scroll.
    const step = (row[1]?.left ?? 0) - (row[0]?.left ?? 0);
    if (step <= 0) {
      for (const { card, face } of row) {
        card.style.removeProperty("z-index");
        face?.style.removeProperty("transform");
        face?.style.removeProperty("filter");
      }
      return;
    }
    const distances = row.map(({ left }) => (left - carousel.scrollLeft) / step);
    const levels = stackLevels(distances);
    const active = levels.indexOf(Math.max(...levels));
    row.forEach(({ card, face, width, tilt }, i) => {
      card.style.zIndex = String(levels[i]);
      if (!face) return;
      if (effect && !reducedMotion.matches) {
        const { x, rotate, brightness } = swapOffset(distances[i] ?? 0, tilt, width, effect);
        face.style.transform = `translateX(${x.toFixed(2)}px) rotate(${rotate.toFixed(3)}deg)`;
        face.style.filter = `brightness(${brightness.toFixed(3)})`;
      } else {
        face.style.removeProperty("transform");
        face.style.removeProperty("filter");
      }
    });
    dots.forEach((dot, i) => dot.toggleAttribute("data-active", i === active));
  };
  const schedule = (): void => {
    frame ||= requestAnimationFrame(update);
  };
  const measure = (): void => {
    row = cards
      .map((card) => ({
        card,
        face: card.querySelector<HTMLElement>(".proj__card"),
        left: restOf(card),
        width: card.offsetWidth,
        tilt: parseFloat(getComputedStyle(card).getPropertyValue("--tilt")) || 0,
      }))
      .sort((a, b) => a.left - b.left);
    update();
  };
  carousel.addEventListener("scroll", schedule, { passive: true });
  reducedMotion.addEventListener("change", measure);
  // Runs once when observation starts, then on rotation and window resizes.
  new ResizeObserver(measure).observe(carousel);

  carousel.addEventListener("focusin", (event) => {
    const card = cards.find((c) => c === event.target);
    if (card?.matches(":focus-visible")) carousel.scrollTo({ left: restOf(card), behavior: "instant" });
  });

  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      for (const img of carousel.querySelectorAll("img")) img.loading = "eager";
    },
    { rootMargin: LOAD_AHEAD },
  );
  near.observe(carousel);
}

const carousel = document.querySelector<HTMLElement>("[data-projects-carousel]");
if (carousel) enhance(carousel, [...document.querySelectorAll<HTMLElement>("[data-projects-dot]")]);
