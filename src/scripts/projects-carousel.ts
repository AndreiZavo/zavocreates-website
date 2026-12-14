/**
 * Phone carousel of the featured projects (src/components/FeaturedProjects.astro, Ruling R20).
 *
 * Swiping and snapping are plain CSS scroll-snap and work without this script. It only:
 * - marks the card the row rests on (it lies on top of its neighbours) and its dot;
 * - centres a card that gets keyboard focus (browsers leave it alone if a sliver already shows);
 * - loads all covers once the carousel is within one viewport of the screen. The browser's own lazy
 *   loading would wait until a card is swiped into view and show it blank first.
 */
const LOAD_AHEAD = "100% 0px";

function enhance(carousel: HTMLElement, dots: HTMLElement[]): void {
  const cards = [...carousel.querySelectorAll<HTMLElement>(".proj")];
  /** scrollLeft that centres the card, as far as the row can scroll. */
  const restOf = (card: HTMLElement): number => {
    const max = Math.max(0, carousel.scrollWidth - carousel.clientWidth);
    return Math.min(max, Math.max(0, card.offsetLeft + card.offsetWidth / 2 - carousel.clientWidth / 2));
  };

  /** Resting positions from left to right; measured on resize only, not while scrolling. */
  let rests: { card: HTMLElement; left: number }[] = [];
  let frame = 0;
  const update = (): void => {
    frame = 0;
    const distances = rests.map((rest) => Math.abs(rest.left - carousel.scrollLeft));
    const active = distances.indexOf(Math.min(...distances));
    dots.forEach((dot, i) => dot.toggleAttribute("data-active", i === active));
    rests.forEach(({ card }, i) => card.toggleAttribute("data-active", i === active));
  };
  carousel.addEventListener("scroll", () => (frame ||= requestAnimationFrame(update)), { passive: true });
  // Runs once when observation starts, then on rotation and window resizes.
  new ResizeObserver(() => {
    rests = cards.map((card) => ({ card, left: restOf(card) })).sort((a, b) => a.left - b.left);
    update();
  }).observe(carousel);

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
