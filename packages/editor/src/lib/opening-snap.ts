import type { SnappingMode } from './snapping-mode'

/**
 * Wall openings (doors, windows) snap along their host wall at a fixed 5 cm
 * step in `grid` mode (user decision of 2026-12-15, M24 quinquies D1) — not at
 * the editor grid step, which is meant for walls and furniture. The step is
 * measured from the wall start to the opening's EDGE, so "the door starts at
 * 35 cm from the wall end" reads cleanly whatever the opening width.
 */
export const OPENING_SNAP_STEP_M = 0.05

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * Quantize an opening's centre so its edges (centre ± size / 2) land on a
 * multiple of `step`. Used along the wall (size = width) and for a window's
 * height on the wall (size = height → the sill lands on the step).
 */
export function snapOpeningEdgeToStep(
  center: number,
  size: number,
  step = OPENING_SNAP_STEP_M,
): number {
  if (step <= 0) return center
  const offset = positiveModulo(size / 2, step)
  // Round the tiny float residue away so 0.35 stays 0.35, not 0.35000000000000003.
  return Math.round((Math.round((center - offset) / step) * step + offset) * 1e9) / 1e9
}

/** Whether the along-wall pull onto wall ends / other openings applies. Grid
 *  and alignment work together for openings: a nearby edge or centre wins,
 *  otherwise the 5 cm step decides. */
export function openingAlignmentPullActive(mode: SnappingMode, magneticEnabled = true): boolean {
  return mode === 'grid' || (mode === 'lines' && magneticEnabled)
}

/**
 * The along-wall (or vertical) position of an opening for the active mode:
 *
 * - `grid`  → `aligned` (a wall end / neighbour edge or centre within the pull
 *   threshold) when there is one, else the 5 cm step on the opening's edge;
 * - `lines` → `aligned` when there is one, else the raw cursor;
 * - `off` (or any other mode) → the raw cursor.
 */
export function resolveOpeningSnap(args: {
  raw: number
  size: number
  aligned: number | null
  mode: SnappingMode
  magneticEnabled?: boolean
}): number {
  const { raw, size, aligned, mode, magneticEnabled = true } = args
  if (aligned !== null && openingAlignmentPullActive(mode, magneticEnabled)) return aligned
  return mode === 'grid' ? snapOpeningEdgeToStep(raw, size) : raw
}
