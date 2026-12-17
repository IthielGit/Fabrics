import { describe, expect, test } from 'vitest'
import { type AnyNode, type AnyNodeId, LevelNode } from '../../schema'
import type { WallNode } from '../../schema/nodes/wall'
import { justifyOutlineWalls } from './wall-inside-justification'
import { planWallRectangle } from './wall-operations'
import { attachRectangleToWalls } from './wall-rectangle-attach'

type P = [number, number]

const level = LevelNode.parse({ id: 'level_attach', children: [] })
const nodes = (walls: WallNode[]) =>
  Object.fromEntries([level, ...walls].map((n) => [n.id, n])) as Record<AnyNodeId, AnyNode>

/** Room A, 500 × 500 cm, drawn as the Rectangle tool draws it (thickness inside). */
function roomA(): WallNode[] {
  const a: P = [-5, -2.5]
  const b: P = [0, 2.5]
  const plan = planWallRectangle(nodes([]), {
    levelId: level.id,
    start: a,
    end: b,
    wallDefaults: { thickness: 0.22 },
  })
  const outline: P[] = [a, [b[0], a[1]], b, [a[0], b[1]]]
  return justifyOutlineWalls(plan.walls, outline, []).map(
    (wall) => ({ ...wall, parentId: level.id }) as WallNode,
  )
}

/** Room B drawn with the Rectangle tool against room A, as `createWallRectangle` does. */
function roomB(start: P, end: P) {
  const existing = roomA()
  const attached = attachRectangleToWalls(start, end, existing)
  const plan = planWallRectangle(nodes(existing), {
    levelId: level.id,
    ...attached,
    wallDefaults: { thickness: 0.22 },
  })
  return { attached, plan, existing }
}

describe('attachRectangleToWalls (Fabrics, 2026-12-17)', () => {
  test('a first corner a few cm off the shared corner lands on it: one shared wall, flush top', () => {
    // The user's case: the first corner clicked beside room A's corner, 13 cm too high and 8 cm right.
    const { attached, plan } = roomB([0.08, -2.63], [5.2, 2.5])
    expect(attached.start).toEqual([0, -2.5])
    expect(attached.end).toEqual([5.2, 2.5])
    // Room A's right wall is the shared wall: only the 3 other sides are new.
    expect(plan.walls).toHaveLength(3)
    expect(plan.changes.delete).toHaveLength(0)
  })

  test('a side drawn beside a wall, inside its thickness, merges with it instead of doubling', () => {
    const { attached, plan } = roomB([-0.2, -2.5], [5, 2.5])
    expect(attached.start).toEqual([0, -2.5])
    expect(plan.walls).toHaveLength(3)
  })

  test('a side clearly away from every wall stays where it was drawn', () => {
    // 30 cm below room A's corner: a deliberate click along the wall, not a slip.
    const { attached } = roomB([0, -2.2], [5, 2.5])
    expect(attached.start).toEqual([0, -2.2])
    // 60 cm right of room A: a separate room.
    expect(roomB([0.6, -2.5], [5, 2.5]).attached.start).toEqual([0.6, -2.5])
  })

  test('the corners keep their roles whatever the drawing direction', () => {
    const { attached } = roomB([5.2, 2.6], [0.05, -2.45])
    expect(attached.start).toEqual([5.2, 2.5])
    expect(attached.end).toEqual([0, -2.5])
  })

  test('no move leaves a side under 5 cm', () => {
    const wall = roomA()[1]!
    // A 4 cm sliver beside room A's right wall is left as drawn.
    expect(attachRectangleToWalls([0.01, -2.5], [0.05, 2.5], [wall])).toEqual({
      start: [0.01, -2.5],
      end: [0.05, 2.5],
    })
  })
})
