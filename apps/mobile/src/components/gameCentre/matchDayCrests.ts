/** Each crest sits in a 51pt pale disc; the discs overlap by 21.3pt (Figma 497:64453). */
export const MATCH_DAY_DISC = 51;
export const MATCH_DAY_CREST = 34;
export const MATCH_DAY_STEP = MATCH_DAY_DISC - 21.3;
const MAX_CRESTS = 10;

/** How many discs fit across `width`: as many as the Figma size allows, never more than ten. */
export function crestsThatFit(width: number, available: number): number {
  if (width < MATCH_DAY_DISC) return 0;
  return Math.min(available, MAX_CRESTS, Math.floor((width - MATCH_DAY_DISC) / MATCH_DAY_STEP) + 1);
}
