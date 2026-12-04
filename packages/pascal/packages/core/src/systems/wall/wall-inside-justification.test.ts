import { describe, expect, test } from 'bun:test'
import type { WallNode } from '../../schema/nodes/wall'
import { justificationInsidePolygon, justifyWallsInsidePolygon } from './wall-inside-justification'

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
