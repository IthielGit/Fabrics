import { type Point2D, pointInPolygon } from '../../lib/polygon-relations'
import type { WallNode } from '../../schema/nodes/wall'
import type { WallJustification } from './wall-frame'

/** How far beside the wall's midpoint the inside is probed (metres). */
const PROBE = 0.005

/**
 * Fabrics (2026-12-04): the justification that keeps a drawn wall's line on
 * its OUTSIDE face, its body running into `polygon` (the closed outline the
 * walls were drawn around, as Revit's "finish face: exterior"). Drawing a
 * 2000 mm room then gives 2000 mm outside, the thickness taken from the
 * inside. `undefined` when neither side of the midpoint is inside (a wall off
 * the outline, a degenerate wall): the wall stays centred.
 */
export function justificationInsidePolygon(
  wall: Pick<WallNode, 'start' | 'end'>,
  polygon: readonly Point2D[],
): WallJustification | undefined {
  const [ax, az] = wall.start
  const [bx, bz] = wall.end
  const dx = bx - ax
  const dz = bz - az
  const length = Math.hypot(dx, dz)
  if (length < 1e-9 || polygon.length < 3) return undefined
  // Face `a` lies on the +normal side, normal = perp(end - start) = (-dz, dx).
  const nx = -dz / length
  const nz = dx / length
  const mx = (ax + bx) / 2
  const mz = (az + bz) / 2
  const ring = [...polygon]
  const plus = pointInPolygon([mx + nx * PROBE, mz + nz * PROBE], ring, { includeBoundary: false })
  const minus = pointInPolygon([mx - nx * PROBE, mz - nz * PROBE], ring, { includeBoundary: false })
  if (plus === minus) return undefined
  return plus ? 'a' : 'b'
}

/**
 * `walls` with the justification of `justificationInsidePolygon`: only plain
 * walls (not railings or curtain walls) still centred are changed; the others
 * are returned as they are.
 */
export function justifyWallsInsidePolygon<T extends WallNode>(
  walls: readonly T[],
  polygon: readonly Point2D[],
): T[] {
  return walls.map((wall) => {
    if (wall.justification !== undefined) return wall
    if (wall.wallType && wall.wallType !== 'standard') return wall
    const justification = justificationInsidePolygon(wall, polygon)
    return justification ? { ...wall, justification } : wall
  })
}
