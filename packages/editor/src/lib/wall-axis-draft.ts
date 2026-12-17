import { wallAxisEnd, wallAxisSkeleton, type WallNode, type WallPlanPoint } from '@fabrics/core'
import { getWallDrawVariant, getWallLineKind } from './wall-draw-variant'

/**
 * Fabrics (2026-12-17, user request): the Walls tool draws on the axis of walls, the Rectangle and
 * Polygon rooms on their outside face. True while the Walls tool draws walls or railings (not
 * invisible separators, which join the stored lines).
 */
export function wallsToolDrawsOnAxis(): boolean {
  return getWallDrawVariant() === 'walls' && getWallLineKind() !== 'invisible'
}

/** The walls a wall draft snaps to: their axis skeleton for the Walls tool, else as they are. */
export function wallDraftSnapTargets(walls: WallNode[]): WallNode[] {
  return wallsToolDrawsOnAxis() ? wallAxisSkeleton(walls) : walls
}

/** Where a Walls run goes on after `wall`: its axis end for the Walls tool, else its end. */
export function wallRunNextStart(wall: WallNode, levelWalls: readonly WallNode[]): WallPlanPoint {
  return wallsToolDrawsOnAxis() ? wallAxisEnd(wall, levelWalls) : [wall.end[0], wall.end[1]]
}

/** A Walls segment closer than this to square (radians, about 4°) is drawn square. */
const SQUARE_TOLERANCE = (4 * Math.PI) / 180

/**
 * The end of a Walls segment drafted from an axis point: the axis lies off the grid (half a wall
 * off a face drawn on it), so a grid end a few degrees off square is brought square to `start`,
 * keeping its own coordinate along the wall. Ends locked onto a wall, other tools and other
 * segments are left alone.
 */
export function squareAxisDraftEnd(
  start: WallPlanPoint | null | undefined,
  end: WallPlanPoint,
  locked: boolean,
): WallPlanPoint {
  if (!start || locked || !wallsToolDrawsOnAxis()) return end
  const dx = end[0] - start[0]
  const dz = end[1] - start[1]
  if (Math.hypot(dx, dz) < 1e-6) return end
  const angle = Math.atan2(Math.abs(dz), Math.abs(dx))
  if (angle < SQUARE_TOLERANCE) return [end[0], start[1]]
  if (Math.PI / 2 - angle < SQUARE_TOLERANCE) return [start[0], end[1]]
  return end
}
