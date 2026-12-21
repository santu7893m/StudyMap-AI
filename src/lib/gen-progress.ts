/**
 * Progress model for roadmap generation.
 *
 * Generation runs in three real, awaited stages:
 *   1. AI generation        → snaps to `aiDone`
 *   2. Resource pre-fetch    → snaps to `resourcesDone`
 *   3. Save to DB            → snaps to `saved`
 *
 * We can't get token-level progress out of a single AI call, so within each
 * stage we "creep" the bar toward a soft ceiling (just below the real one),
 * decelerating as it approaches so it's always moving but never pretends to
 * finish. When a stage's await actually resolves, we SNAP to the real ceiling —
 * that visible jump is the honest live signal that a milestone was reached.
 */

/** Hard ceilings — the bar snaps to these exactly when each real stage completes. */
export const GEN_STAGES = {
  start: 2,
  aiDone: 65,
  resourcesDone: 88,
  saved: 100,
} as const;

/** Soft ceilings the bar creeps toward *while* each stage is still running.
 *  Kept a few points below the hard ceiling so completing the stage produces a
 *  visible forward snap, while still leaving runway to keep moving on a slow run. */
export const GEN_SOFT_CEILINGS = {
  ai: 62,
  resources: 86,
  save: 98,
} as const;

/**
 * One eased creep step (called on a ~120ms interval): move `current` a small
 * fraction of the remaining distance to `softCeiling`, decelerating as it
 * approaches but never exceeding it.
 *
 * `factor` is deliberately gentle so the eased approach spans the whole
 * *expected* stage duration (~15–20s for the AI stage) rather than racing to
 * the ceiling and plateauing. `minStep` keeps a tiny perceptible trickle so the
 * bar never appears to hard-freeze while a stage is still running. Because the
 * soft ceiling sits below the real stage ceiling, completing the stage always
 * produces a visible forward snap.
 */
export function creepStep(
  current: number,
  softCeiling: number,
  factor = 0.018,
  minStep = 0.05,
): number {
  if (current >= softCeiling) return softCeiling;
  const eased = (softCeiling - current) * factor;
  const next = current + Math.max(minStep, eased);
  return Math.min(next, softCeiling);
}
