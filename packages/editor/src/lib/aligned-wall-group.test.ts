import { beforeEach, describe, expect, test } from 'vitest'
import {
  BuildingNode,
  clearSceneHistory,
  LevelNode,
  structureChangeBatch,
  useScene,
  WallNode,
} from '@fabrics/core'
import { alignedWallGroup } from './aligned-wall-group'
import { commitAlignedWallsPush } from './room-handle-drag'

const LEVEL = 'level_aligned'
const wall = (id: string, start: [number, number], end: [number, number], thickness = 0.2) =>
  WallNode.parse({ id: `wall_${id}`, parentId: LEVEL, start, end, thickness })

describe('alignedWallGroup', () => {
  test('walls on one line make a group, moving square to it', () => {
    const group = alignedWallGroup([wall('a', [0, 0], [3, 0]), wall('b', [3, 0], [7, 0])])
    expect(group?.wallIds).toEqual(['wall_a', 'wall_b'])
    expect(Math.abs(group!.axis[1])).toBeCloseTo(1, 10)
    expect(group!.axis[0]).toBeCloseTo(0, 10)
  })

  test('walls of different thickness flush on one side still count', () => {
    // Axis of the thin wall is 5 cm in from the thick one's: within half the thickest.
    expect(
      alignedWallGroup([wall('a', [0, 0], [3, 0], 0.3), wall('b', [3, 0.05], [7, 0.05], 0.2)]),
    ).not.toBeNull()
  })

  test('parallel walls on different lines or crossing walls do not', () => {
    expect(alignedWallGroup([wall('a', [0, 0], [3, 0]), wall('b', [0, 2], [3, 2])])).toBeNull()
    expect(alignedWallGroup([wall('a', [0, 0], [3, 0]), wall('b', [3, 0], [3, 4])])).toBeNull()
    expect(alignedWallGroup([])).toBeNull()
  })

  test('a lone straight wall moves square to itself too (Fabrics, 2026-12-12)', () => {
    const group = alignedWallGroup([wall('a', [0, 0], [3, 0])])
    expect(group?.wallIds).toEqual(['wall_a'])
    expect(Math.abs(group!.axis[1])).toBeCloseTo(1, 10)
  })

  test('a turned line works the same', () => {
    const group = alignedWallGroup([wall('a', [0, 0], [2, 2]), wall('b', [2, 2], [5, 5])])
    expect(group).not.toBeNull()
    expect(Math.abs(group!.axis[0])).toBeCloseTo(Math.SQRT1_2, 10)
  })
})

describe('commitAlignedWallsPush', () => {
  beforeEach(() => {
    const building = BuildingNode.parse({ id: 'building_aligned', children: [LEVEL] })
    const level = LevelNode.parse({ id: LEVEL, parentId: building.id })
    useScene.setState({
      nodes: { [building.id]: building, [level.id]: level },
      rootNodeIds: [building.id],
      dirtyNodes: new Set(),
    })
    // Two rooms side by side; the south side is two walls on one line.
    const walls = [
      wall('s1', [0, 0], [4, 0]),
      wall('s2', [4, 0], [9, 0]),
      wall('e', [9, 0], [9, 5]),
      wall('n', [9, 5], [0, 5]),
      wall('w', [0, 5], [0, 0]),
      wall('mid', [4, 0], [4, 5]),
    ]
    useScene
      .getState()
      .applyNodeChanges(structureChangeBatch(walls.map((node) => ({ op: 'create', node }))))
    clearSceneHistory()
  })

  test('moves the whole line by the typed distance, joined walls follow, one undo step', () => {
    const nodes = useScene.getState().nodes
    const group = alignedWallGroup([nodes.wall_s1, nodes.wall_s2])!
    // The axis may point either way: move 0.5 m towards -z (outwards).
    const distance = group.axis[1] > 0 ? -0.5 : 0.5
    expect(commitAlignedWallsPush(group.wallIds, group.axis, distance)).toBe(true)

    const after = useScene.getState().nodes
    const south = Object.values(after).filter(
      (n): n is WallNode =>
        n.type === 'wall' && Math.abs(n.start[1] - n.end[1]) < 1e-6 && n.start[1] < 1,
    )
    expect(south.length).toBeGreaterThanOrEqual(2)
    for (const w of south) expect(w.start[1]).toBeCloseTo(-0.5, 6)
    // The east, west and middle walls now reach the moved line.
    for (const id of ['wall_e', 'wall_w', 'wall_mid'] as const) {
      const w = after[id] as WallNode
      expect(Math.min(w.start[1], w.end[1])).toBeCloseTo(-0.5, 6)
    }
    expect(useScene.temporal.getState().pastStates).toHaveLength(1)
  })

  test('a zero distance writes nothing', () => {
    const nodes = useScene.getState().nodes
    const group = alignedWallGroup([nodes.wall_s1, nodes.wall_s2])!
    expect(commitAlignedWallsPush(group.wallIds, group.axis, 0)).toBe(false)
    expect(useScene.temporal.getState().pastStates).toHaveLength(0)
  })
})
