import type { WallNode } from '../../schema/nodes/wall'
import type { WallPlanPoint } from './wall-move'
import { isCurvedWall } from './wall-curve'

/** A wall's line counts as square to the plan axes within this (metres over its length). */
const SQUARE = 1e-6
/** Beyond a wall's thickness, how much more a side may be off it and still be laid on it (metres). */
const MARGIN = 0.02
/** The smallest rectangle side, as `wallRectangleCorners` (metres). */
const MIN_SIDE = 0.05

type Side = { line: number; from: number; to: number }

/** The plan axis a straight wall runs along (0: x, 1: z), with its line and extent; null otherwise. */
function squareWall(wall: WallNode): { axis: 0 | 1; line: number; from: number; to: number } | null {
  if (isCurvedWall(wall)) return null
  const [x1, z1] = wall.start
  const [x2, z2] = wall.end
  if (Math.abs(z2 - z1) <= SQUARE && Math.abs(x2 - x1) > SQUARE)
    return { axis: 0, line: z1, from: Math.min(x1, x2), to: Math.max(x1, x2) }
  if (Math.abs(x2 - x1) <= SQUARE && Math.abs(z2 - z1) > SQUARE)
    return { axis: 1, line: x1, from: Math.min(z1, z2), to: Math.max(z1, z2) }
  return null
}

/**
 * The line of the nearest existing wall parallel to `side` that the side lies against: off it by at
 * most that wall's thickness (plus a hair), and alongside it or in its continuation (their extents
 * overlap, or are apart by no more than that reach). Null when no wall is close.
 */
function attachLine(side: Side, axis: 0 | 1, walls: readonly WallNode[]): number | null {
  let best: number | null = null
  let bestOff = Number.POSITIVE_INFINITY
  for (const wall of walls) {
    const square = squareWall(wall)
    if (!square || square.axis !== axis) continue
    const reach = Math.max(wall.thickness ?? 0, MIN_SIDE) + MARGIN
    const off = Math.abs(square.line - side.line)
    if (off > reach || off >= bestOff) continue
    if (square.to < side.from - reach || square.from > side.to + reach) continue
    best = square.line
    bestOff = off
  }
  return best
}

/**
 * Fabrics (2026-12-17, user request): a Rectangle drawn against existing walls is laid onto them. Each
 * side lying within a wall's thickness of a parallel straight wall, alongside it or in its continuation,
 * moves onto that wall's line, so the walls merge into one shared wall or join end to end instead of
 * doubling side by side or stepping by a few centimetres. Sides off every wall stay where drawn; a move
 * that would leave a side under 5 cm is not made. Returns the two corners, each in its own role.
 */
export function attachRectangleToWalls(
  start: WallPlanPoint,
  end: WallPlanPoint,
  walls: readonly WallNode[],
): { start: WallPlanPoint; end: WallPlanPoint } {
  const next: [WallPlanPoint, WallPlanPoint] = [
    [start[0], start[1]],
    [end[0], end[1]],
  ]
  // Sides square to x (lines of constant z) use axis 0; sides square to z (constant x) use axis 1.
  for (const axis of [0, 1] as const) {
    const lineCoord = axis === 0 ? 1 : 0
    const spanCoord = axis === 0 ? 0 : 1
    const from = Math.min(next[0][spanCoord], next[1][spanCoord])
    const to = Math.max(next[0][spanCoord], next[1][spanCoord])
    const lines = [next[0][lineCoord], next[1][lineCoord]].map((line) =>
      attachLine({ line, from, to }, axis, walls),
    )
    const moved = lines.map((line, i) => line ?? next[i as 0 | 1][lineCoord])
    if (Math.abs(moved[0]! - moved[1]!) < MIN_SIDE) continue
    next[0][lineCoord] = moved[0]!
    next[1][lineCoord] = moved[1]!
  }
  return { start: next[0], end: next[1] }
}
