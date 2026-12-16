import { describe, expect, test } from 'vitest'
import type { WallNode } from '../../schema/nodes/wall'
import { type AnyNode, type AnyNodeId, LevelNode, WallNode as WallSchema } from '../../schema'
import { getWallBodyLine } from './wall-frame'
import {
  justificationInsidePolygon,
  justifyOutlineWalls,
  justifyWallsAlongExisting,
  justifyWallsInsidePolygon,
} from './wall-inside-justification'
import { planWallRectangle } from './wall-operations'

const square: [number, number][] = [
  [0, 0],
  [2, 0],
  [2, 2],
  [0, 2],
]

const wall = (start: [number, number], end: [number, number], extra: Partial<WallNode> = {}) =>
  ({ id: 'wall_x', type: 'wall', start, end, thickness: 0.22, ...extra }) as unknown as WallNode

describe('justificationInsidePolygon (Fabrics)', () => {
  test('puts the body on the side of the outline, whatever the drawing direction', () => {
    // (0,0) → (2,0): +normal is (0, 1), into the square → face a.
    expect(justificationInsidePolygon(wall([0, 0], [2, 0]), square)).toBe('a')
    // Drawn the other way, the inside is on face b.
    expect(justificationInsidePolygon(wall([2, 0], [0, 0]), square)).toBe('b')
    // Going round the square the same way, every side has the inside on the same face.
    expect(justificationInsidePolygon(wall([2, 0], [2, 2]), square)).toBe('a')
    expect(justificationInsidePolygon(wall([0, 2], [0, 0]), square)).toBe('a')
    expect(justificationInsidePolygon(wall([2, 2], [2, 0]), square)).toBe('b')
  })

  test('a wall off the outline or without length stays centred', () => {
    expect(justificationInsidePolygon(wall([5, 5], [6, 5]), square)).toBeUndefined()
    expect(justificationInsidePolygon(wall([1, 1], [1, 1]), square)).toBeUndefined()
  })

  test('only centred plain walls change', () => {
    const [plain, set, railing] = justifyWallsInsidePolygon(
      [
        wall([0, 0], [2, 0]),
        wall([2, 0], [2, 2], { justification: 'a' }),
        wall([2, 2], [0, 2], { wallType: 'railing' }),
      ],
      square,
    )
    expect(plain!.justification).toBe('a')
    expect(set!.justification).toBe('a')
    expect(railing!.justification).toBeUndefined()
  })
})

describe('justifyOutlineWalls (Fabrics)', () => {
  const level = LevelNode.parse({ id: 'level_rect', children: [] })
  const map = (nodes: AnyNode[]) =>
    Object.fromEntries([level, ...nodes].map((n) => [n.id, n])) as Record<AnyNodeId, AnyNode>
  const outline = (a: [number, number], b: [number, number]): [number, number][] => [
    a,
    [b[0], a[1]],
    b,
    [a[0], b[1]],
  ]
  /** The rectangle tool's own path, without the store: plan, then justify. */
  const drawRectangle = (nodes: AnyNode[], a: [number, number], b: [number, number]) => {
    const plan = planWallRectangle(map(nodes), {
      levelId: level.id,
      start: a,
      end: b,
      wallDefaults: { thickness: 0.22 },
    })
    const existing = nodes.filter((n): n is WallNode => n.type === 'wall')
    return justifyOutlineWalls(plan.walls, outline(a, b), existing)
  }
  const bodyX = (w: WallNode) => getWallBodyLine(w).start.x

  test('a side run on past an existing wall stays flush with it (900 × 600 cm, then 800 × 700 cm)', () => {
    const building = drawRectangle([], [0, 0], [9, 6])
    const extension = drawRectangle(building, [9, 0], [17, 7])
    const shared = building.find((w) => w.start[0] === 9 && w.end[0] === 9)!
    const overhang = extension.find((w) => w.start[0] === 9 && w.end[0] === 9)!
    expect([overhang.start[1], overhang.end[1]].sort()).toEqual([6, 7])
    // Same body line as the wall it continues: no 22 cm step inside the new room.
    expect(bodyX(overhang)).toBeCloseTo(bodyX(shared), 6)
    expect(bodyX(overhang)).toBeCloseTo(9 - 0.11, 6)
  })

  test('the same holds whatever corner the new rectangle is drawn from', () => {
    const building = drawRectangle([], [0, 0], [9, 6])
    const extension = drawRectangle(building, [17, 7], [9, 0])
    const overhang = extension.find((w) => w.start[0] === 9 && w.end[0] === 9)!
    expect(bodyX(overhang)).toBeCloseTo(9 - 0.11, 6)
  })

  test('a centred wall is continued centred', () => {
    const centred = WallSchema.parse({ parentId: level.id, start: [9, 0], end: [9, 6], thickness: 0.22 })
    const extension = drawRectangle([centred], [9, 0], [17, 7])
    const overhang = extension.find((w) => w.start[0] === 9 && w.end[0] === 9)!
    expect(overhang.justification).toBeUndefined()
  })

  test('sides that continue no wall keep their thickness inside the rectangle', () => {
    const building = drawRectangle([], [0, 0], [9, 6])
    const extension = drawRectangle(building, [9, 0], [17, 7])
    const right = extension.find((w) => w.start[0] === 17 && w.end[0] === 17)!
    expect(bodyX(right)).toBeCloseTo(17 - 0.11, 6)
  })

  test('a wall merely parallel to a side, or off its line, changes nothing', () => {
    const apart = WallSchema.parse({ parentId: level.id, start: [9.5, -3], end: [9.5, -1], justification: 'b' })
    const walls = drawRectangle([apart], [0, 0], [9, 6])
    const right = walls.find((w) => w.start[0] === 9 && w.end[0] === 9)!
    expect(bodyX(right)).toBeCloseTo(9 - 0.11, 6)
  })
})

describe('justifyWallsAlongExisting (Fabrics)', () => {
  const existing = wall([0, 0], [4, 0], { id: 'wall_old', justification: 'b' })
  test('a wall drawn over part of an existing wall and past it keeps its side', () => {
    const drawn = wall([2, 0], [6, 0], { id: 'wall_new' })
    expect(justifyWallsAlongExisting([drawn], [existing])[0]!.justification).toBe('b')
  })
  test('a parallel wall off the line, or one already justified, is left as it is', () => {
    const apart = wall([4, 0.3], [6, 0.3], { id: 'wall_new' })
    expect(justifyWallsAlongExisting([apart], [existing])[0]).toBe(apart)
    const set = wall([4, 0], [6, 0], { id: 'wall_new', justification: 'a' })
    expect(justifyWallsAlongExisting([set], [existing])[0]).toBe(set)
  })
})
