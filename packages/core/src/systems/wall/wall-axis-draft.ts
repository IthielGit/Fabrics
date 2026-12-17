import type { WallNode } from '../../schema/nodes/wall'
import { isCurvedWall } from './wall-curve'
import { getWallBodyCenterOffset } from './wall-frame'
import type { WallPlanPoint } from './wall-move'

/**
 * Fabrics (2026-12-17, user request): the Walls tool draws on the AXIS of walls. A wall's stored line
 * (`start` → `end`) is one of its faces when it is justified (a Rectangle or Polygon room keeps its
 * outside measure that way), so snapping to it put the cursor on the outside face and a wall drawn on
 * from it ran half a thickness off. The tool snaps instead to the axis skeleton of the walls
 * (`wallAxisSkeleton`), and the wall it draws is put back on the stored lines when it is placed
 * (`axisDraftToReference`), so corners stay joined. Pure functions, metres.
 */

/** Points this close are the same point (metres). */
const SAME = 1e-6
/** Directions closer than this (sine of the angle) are parallel. */
const PARALLEL = 1e-6

type Vec = [number, number]

type AxisFrame = {
  wall: WallNode
  /** Unit direction start → end. */
  dir: Vec
  /** From the stored line to the axis. */
  shift: Vec
  axisStart: Vec
  axisEnd: Vec
}

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k]
const cross = (a: Vec, b: Vec) => a[0] * b[1] - a[1] * b[0]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1]
const near = (a: Vec, b: Vec, tolerance = SAME) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tolerance

/** The straight wall's frame, its axis running from its stored ends; null for a curved or empty wall. */
function axisFrame(wall: WallNode): AxisFrame | null {
  if (isCurvedWall(wall)) return null
  const start: Vec = [wall.start[0], wall.start[1]]
  const end: Vec = [wall.end[0], wall.end[1]]
  const delta = sub(end, start)
  const length = Math.hypot(delta[0], delta[1])
  if (length < SAME) return null
  const dir: Vec = [delta[0] / length, delta[1] / length]
  // Faces are measured along the +normal, perp(end - start) = (-dz, dx).
  const shift = scale([-dir[1], dir[0]], getWallBodyCenterOffset(wall))
  return { wall, dir, shift, axisStart: add(start, shift), axisEnd: add(end, shift) }
}

/** Where two lines (point, direction) cross; null when parallel. */
function crossing(p: Vec, u: Vec, q: Vec, v: Vec): Vec | null {
  const denominator = cross(u, v)
  if (Math.abs(denominator) < PARALLEL) return null
  return add(p, scale(u, cross(sub(q, p), v) / denominator))
}

/** True when `point` lies on the stored segment of `wall`, ends included. */
function onSegment(point: Vec, wall: WallNode): boolean {
  const start: Vec = [wall.start[0], wall.start[1]]
  const delta = sub([wall.end[0], wall.end[1]], start)
  const length2 = dot(delta, delta)
  if (length2 < SAME * SAME) return false
  const t = dot(sub(point, start), delta) / length2
  if (t < -SAME || t > 1 + SAME) return false
  return near(point, add(start, scale(delta, t)))
}

/**
 * The axis end of `frame` at its stored end `end`: where its axis meets the axis of a straight wall
 * it joins there at an angle (the middle of the corner block, at an L, a T or a cross), else its
 * stored end moved onto the axis.
 */
function axisEndAt(frame: AxisFrame, end: Vec, frames: readonly AxisFrame[]): Vec {
  const own = add(end, frame.shift)
  for (const other of frames) {
    if (other === frame || !onSegment(end, other.wall)) continue
    const meet = crossing(own, frame.dir, other.axisStart, other.dir)
    if (meet) return meet
  }
  return own
}

function axisFrames(walls: readonly WallNode[]): AxisFrame[] {
  const frames = walls.flatMap((wall) => {
    const frame = axisFrame(wall)
    return frame ? [frame] : []
  })
  for (const frame of frames) {
    const start: Vec = [frame.wall.start[0], frame.wall.start[1]]
    const end: Vec = [frame.wall.end[0], frame.wall.end[1]]
    frame.axisStart = axisEndAt(frame, start, frames)
    frame.axisEnd = axisEndAt(frame, end, frames)
  }
  return frames
}

/**
 * The walls as the Walls tool snaps to them: each straight wall laid on its axis, centred, its ends
 * at the middle of the corner blocks it makes with the walls it joins. Same ids, so a snap still
 * names the wall it locked onto. Curved walls are returned as they are.
 */
export function wallAxisSkeleton(walls: readonly WallNode[]): WallNode[] {
  const frames = new Map(axisFrames(walls).map((frame) => [frame.wall.id, frame]))
  return walls.map((wall) => {
    const frame = frames.get(wall.id)
    if (!frame) return wall
    const moved =
      !near(frame.axisStart, [wall.start[0], wall.start[1]], 0) ||
      !near(frame.axisEnd, [wall.end[0], wall.end[1]], 0) ||
      wall.justification !== undefined
    if (!moved) return wall
    return { ...wall, start: frame.axisStart, end: frame.axisEnd, justification: undefined }
  })
}

/** The axis end of `wall` (its `end`), as the Walls tool chains its next wall from it. */
export function wallAxisEnd(wall: WallNode, walls: readonly WallNode[]): WallPlanPoint {
  const frames = axisFrames(walls.some((other) => other.id === wall.id) ? walls : [...walls, wall])
  const frame = frames.find((entry) => entry.wall.id === wall.id)
  return frame ? [frame.axisEnd[0], frame.axisEnd[1]] : [wall.end[0], wall.end[1]]
}

/**
 * A wall drafted on the axis skeleton, put back on the walls' stored lines so the wall topology
 * joins it. A drafted end on the axis of a justified wall:
 * - when the new wall carries that wall on in a straight line, the whole new wall moves onto that
 *   wall's stored line (it then takes the wall's side, `justifyWallsAlongExisting`), the end at the
 *   wall's own end exactly;
 * - otherwise the end goes to the stored end of that wall when it was drafted at its axis end (an L
 *   or a corner), or slides along the new wall onto the stored line (a T).
 * Ends elsewhere, and walls already on their axis (centred), are left alone.
 */
export function axisDraftToReference(
  start: WallPlanPoint,
  end: WallPlanPoint,
  walls: readonly WallNode[],
): { start: WallPlanPoint; end: WallPlanPoint } {
  const points: [Vec, Vec] = [
    [start[0], start[1]],
    [end[0], end[1]],
  ]
  const delta = sub(points[1], points[0])
  const length = Math.hypot(delta[0], delta[1])
  if (length < SAME) return { start, end }
  const dir: Vec = [delta[0] / length, delta[1] / length]
  const frames = axisFrames(walls).filter((frame) => frame.wall.justification !== undefined)

  type Host = { frame: AxisFrame; end: 'start' | 'end' | null }
  /** The justified walls whose axis the point lies on, at an axis end or along it. */
  const hosts = (point: Vec): Host[] =>
    frames.flatMap((frame): Host[] => {
      const atStart = near(point, frame.axisStart)
      const atEnd = near(point, frame.axisEnd)
      if (atStart || atEnd) return [{ frame, end: atStart ? 'start' : 'end' }]
      const along = sub(point, frame.axisStart)
      const span = sub(frame.axisEnd, frame.axisStart)
      const t = dot(along, span) / dot(span, span)
      if (t <= 0 || t >= 1 || Math.abs(cross(along, frame.dir)) > SAME) return []
      return [{ frame, end: null }]
    })

  const result: [Vec, Vec] = [points[0], points[1]]
  const collinear = [0, 1].flatMap((index) =>
    hosts(points[index]!)
      .filter(({ frame }) => Math.abs(cross(frame.dir, dir)) < PARALLEL)
      .map((host) => ({ ...host, index })),
  )[0]
  if (collinear) {
    // Carried on in a straight line: the whole wall moves onto that wall's stored line.
    const back = scale(collinear.frame.shift, -1)
    result[0] = add(points[0], back)
    result[1] = add(points[1], back)
    if (collinear.end) {
      const stored = collinear.frame.wall[collinear.end]
      result[collinear.index] = [stored[0], stored[1]]
    }
    // The other end, drafted at another wall's axis end, still lands on that wall's stored end.
    const other = 1 - collinear.index
    const corner = hosts(points[other]!).find((host) => host.end)
    if (corner?.end) {
      const stored = corner.frame.wall[corner.end]
      result[other] = [stored[0], stored[1]]
    }
  } else {
    for (const index of [0, 1] as const) {
      const host = hosts(points[index])[0]
      if (!host) continue
      if (host.end) {
        const stored = host.frame.wall[host.end]
        result[index] = [stored[0], stored[1]]
        continue
      }
      // A T: slide along the new wall onto the host's stored line.
      const meet = crossing(points[index], dir, [host.frame.wall.start[0], host.frame.wall.start[1]], host.frame.dir)
      if (meet) result[index] = meet
    }
  }
  return { start: [result[0][0], result[0][1]], end: [result[1][0], result[1][1]] }
}
