/**
 * Fabrics: several selected walls standing on one line (the outer walls of one
 * side of a house, say) move together by a typed distance, square to that
 * line (`commitAlignedWallsPush`). This finds whether a selection is such a
 * group and the axis it moves along.
 */

import {
  type AnyNode,
  getPerpendicularWallMoveAxis,
  getWallThickness,
  type Point,
  type WallNode,
} from '@pascal-app/core'

/** Walls count as parallel within about 0.6°. */
const PARALLEL_SIN = 0.01
/** Smallest band, in metres, a wall's axis may stray from the group's line. */
const MIN_LINE_REACH = 0.05

export type AlignedWallGroup = {
  wallIds: string[]
  /** Unit move axis, square to the line: "+" moves the walls this way. */
  axis: Point
  /** Level the walls stand on. */
  levelId: string
}

/**
 * The aligned group `nodes` make, or null: two or more straight walls of one
 * level, parallel, whose axes lie on one line (within half the thickest wall,
 * so walls of different thickness flush on one side still count).
 */
export function alignedWallGroup(nodes: readonly (AnyNode | undefined)[]): AlignedWallGroup | null {
  if (nodes.length < 2) return null
  const walls: WallNode[] = []
  for (const node of nodes) {
    if (node?.type !== 'wall' || (node.curveOffset ?? 0) !== 0) return null
    walls.push(node)
  }
  const first = walls[0]!
  const levelId = first.parentId
  if (!levelId || walls.some((wall) => wall.parentId !== levelId)) return null
  const axis = getPerpendicularWallMoveAxis(first.start, first.end)
  if (!axis) return null
  const reach = Math.max(MIN_LINE_REACH, ...walls.map((wall) => getWallThickness(wall) / 2))
  const line = first.start[0] * axis[0] + first.start[1] * axis[1]
  for (const wall of walls) {
    const own = getPerpendicularWallMoveAxis(wall.start, wall.end)
    if (!own || Math.abs(own[0] * axis[1] - own[1] * axis[0]) > PARALLEL_SIN) return null
    for (const [x, z] of [wall.start, wall.end])
      if (Math.abs(x * axis[0] + z * axis[1] - line) > reach) return null
  }
  return { wallIds: walls.map((wall) => wall.id), axis: [axis[0], axis[1]], levelId }
}
