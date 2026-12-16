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

/** How close two points or a point and a line must be to count as touching (metres). */
const TOUCH = 0.001

/**
 * The existing straight wall that `wall` runs along or continues: on the same
 * line, and sharing at least a point with it (an end met end to end, or a
 * stretch the new wall is drawn over).
 */
function wallOnSameLine<T extends WallNode>(
  wall: Pick<WallNode, 'id' | 'start' | 'end'>,
  existing: readonly T[],
): T | undefined {
  const [ax, az] = wall.start
  const [bx, bz] = wall.end
  const length = Math.hypot(bx - ax, bz - az)
  if (length < 1e-9) return undefined
  const ux = (bx - ax) / length
  const uz = (bz - az) / length
  const offLine = (p: readonly number[]) => Math.abs((p[0]! - ax) * uz - (p[1]! - az) * ux)
  const along = (p: readonly number[]) => (p[0]! - ax) * ux + (p[1]! - az) * uz
  return existing.find((other) => {
    if (other.id === wall.id || other.curveOffset) return false
    if (offLine(other.start) > TOUCH || offLine(other.end) > TOUCH) return false
    const [s, e] = [along(other.start), along(other.end)].sort((p, q) => p - q) as [number, number]
    return e >= -TOUCH && s <= length + TOUCH
  })
}

/**
 * Fabrics (2026-12-16): `walls` where each still centred plain wall that runs
 * along or continues an existing straight wall in a straight line takes that
 * wall's side, so the line stays flush instead of stepping (by one thickness
 * against a room's inside, by half against a centred draw). A wall continuing
 * a centred wall stays centred. Other walls are returned as they are.
 */
export function justifyWallsAlongExisting<T extends WallNode>(
  walls: readonly T[],
  existing: readonly WallNode[],
): T[] {
  return walls.map((wall) => alongExisting(wall, existing)?.wall ?? wall)
}

/** The wall with the side of the existing wall it lines up with; null when none does. */
function alongExisting<T extends WallNode>(
  wall: T,
  existing: readonly WallNode[],
): { wall: T } | null {
  if (wall.justification !== undefined) return null
  if (wall.wallType && wall.wallType !== 'standard') return null
  const before = wallOnSameLine(wall, existing)
  if (!before) return null
  if (!before.justification) return { wall }
  const sameDirection =
    (wall.end[0] - wall.start[0]) * (before.end[0] - before.start[0]) +
      (wall.end[1] - wall.start[1]) * (before.end[1] - before.start[1]) >
    0
  const justification: WallJustification = sameDirection
    ? before.justification
    : before.justification === 'a'
      ? 'b'
      : 'a'
  return { wall: { ...wall, justification } }
}

/**
 * Fabrics (2026-12-16): the walls of a drawn closed outline (Rectangle,
 * closed Polygon, closed Walls run). A wall lined up with an existing wall
 * keeps that wall's side (`justifyWallsAlongExisting`); every other wall gets
 * `justificationInsidePolygon`.
 */
export function justifyOutlineWalls<T extends WallNode>(
  walls: readonly T[],
  polygon: readonly Point2D[],
  existing: readonly WallNode[],
): T[] {
  return walls.map((wall) => {
    const along = alongExisting(wall, existing)
    if (along) return along.wall
    return justifyWallsInsidePolygon([wall], polygon)[0]!
  })
}
