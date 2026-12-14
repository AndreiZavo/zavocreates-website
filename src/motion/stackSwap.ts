/**
 * Swipe-linked hand-over between two overlapping cards (phone carousel of the featured projects,
 * Ruling R20). At rest neighbours overlap at their corners with the middle card on top. Halfway
 * through a swipe the two cards are equally far from the middle and trade places in the stack, so by
 * then they have drawn apart and straightened up: the trade happens while they do not touch. The cards
 * behind are slightly darker; brightness passes from one card to the other along with the swipe.
 */
import type { EffectOf } from "./transition";

/**
 * Offset of a card from its resting place, and its brightness (1 = the cover as it is). `distance` is how far the card is from the middle of the
 * row, in card steps (negative = left). 0 and 1 are resting positions, 0.5 is the hand-over.
 */
export function swapOffset(
  distance: number,
  tilt: number,
  cardWidth: number,
  effect: Pick<EffectOf<"stackSwap">, "apart" | "straighten" | "dim">,
): { x: number; rotate: number; brightness: number } {
  // Smooth 0 -> 1 -> 0 between two resting positions, flat at both ends and at the hand-over.
  const amount = Math.abs(distance) >= 1 ? 0 : Math.sin(Math.PI * distance) ** 2;
  return {
    x: Math.sign(distance) * effect.apart * cardWidth * amount,
    rotate: -tilt * effect.straighten * amount,
    // Full in the middle, dimmed from one step away, equal for both cards at the hand-over.
    brightness: 1 - effect.dim * Math.sin((Math.PI / 2) * Math.min(1, Math.abs(distance))) ** 2,
  };
}

/** Stack level per card: the closer to the middle, the higher. */
export function stackLevels(distances: number[]): number[] {
  return distances.map((d) => distances.filter((other) => Math.abs(other) > Math.abs(d)).length);
}
