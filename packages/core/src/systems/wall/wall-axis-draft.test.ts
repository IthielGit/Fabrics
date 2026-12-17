import { describe, expect, test } from 'vitest'
import type { WallNode } from '../../schema/nodes/wall'
import { axisDraftToReference, wallAxisEnd, wallAxisSkeleton } from './wall-axis-draft'

type P = [number, number]
const T = 0.22
const H = T / 2

let next = 0
const wall = (start: P, end: P, extra: Partial<WallNode> = {}) =>
  ({ id: `wall_${next++}`, type: 'wall', start, end, thickness: T, ...extra }) as unknown as WallNode

const close = (actual: readonly number[], expected: readonly number[]) => {
  expect(actual[0]).toBeCloseTo(expected[0]!, 9)
  expect(actual[1]).toBeCloseTo(expected[1]!, 9)
}

/**
 * The corner of the user's screenshot: a room drawn with the Rectangle tool, its line on the outside
 * face and the thickness inside. Top wall going left from the outside corner (5, 0), right wall
 * going down from it; the room lies at x < 5, z > 0.
 */
function corner() {
  // (5,0) → (0,0): +normal is (0,-1)… the inside (z > 0) is on face b.
  const top = wall([5, 0], [0, 0], { justification: 'b' })
  // (5,0) → (5,5): +normal is (-1, 0), towards the inside: face a.
  const right = wall([5, 0], [5, 5], { justification: 'a' })
  return { top, right, walls: [top, right] }
}

describe('wallAxisSkeleton (Fabrics, 2026-12-17)', () => {
  test('justified walls are laid on their axis, their corner at the middle of the corner block', () => {
    const { top, right, walls } = corner()
    const [axisTop, axisRight] = wallAxisSkeleton(walls)
    close(axisTop!.start, [5 - H, H])
    close(axisTop!.end, [0, H])
    close(axisRight!.start, [5 - H, H])
    close(axisRight!.end, [5 - H, 5])
    expect(axisTop!.justification).toBeUndefined()
    expect(axisTop!.id).toBe(top.id)
    expect(axisRight!.id).toBe(right.id)
  })

  test('a centred wall is returned as it is', () => {
    const centred = wall([0, 0], [3, 0])
    expect(wallAxisSkeleton([centred])[0]).toBe(centred)
  })

  test('the chained end of a justified wall is its axis end', () => {
    const { right, walls } = corner()
    close(wallAxisEnd(right, walls), [5 - H, 5])
  })
})

describe('axisDraftToReference (Fabrics, 2026-12-17)', () => {
  test('carrying the top wall on to the right: onto its stored line, from its own end', () => {
    // The user's screenshot: a new wall drafted from the middle of the corner, to the right.
    const { walls } = corner()
    const placed = axisDraftToReference([5 - H, H], [9, H], walls)
    close(placed.start, [5, 0])
    close(placed.end, [9, 0])
  })

  test('carrying the right wall on upwards: onto its stored line', () => {
    const { walls } = corner()
    const placed = axisDraftToReference([5 - H, H], [5 - H, -3], walls)
    close(placed.start, [5, 0])
    close(placed.end, [5, -3])
  })

  test('turning off a free wall end: the end joins the stored end (an L)', () => {
    const lone = wall([0, 0], [4, 0], { justification: 'a' })
    // Axis end (4, H); a wall going down from it, square to the wall.
    const placed = axisDraftToReference([4, H], [4, 3], [lone])
    close(placed.start, [4, 0])
    close(placed.end, [4, 3])
  })

  test('a T on the middle of a wall slides onto its stored line', () => {
    const lone = wall([0, 0], [4, 0], { justification: 'a' })
    const placed = axisDraftToReference([2, H], [2, 3], [lone])
    close(placed.start, [2, 0])
    close(placed.end, [2, 3])
  })

  test('ends off every justified axis, and centred walls, are left alone', () => {
    const centred = wall([0, 0], [4, 0])
    expect(axisDraftToReference([4, 0], [4, 3], [centred])).toEqual({ start: [4, 0], end: [4, 3] })
    const { walls } = corner()
    expect(axisDraftToReference([8, 2], [9, 3], walls)).toEqual({ start: [8, 2], end: [9, 3] })
  })

  test('a wall drafted between two corners lands on both stored corners', () => {
    // Two rooms' corners 4 m apart on the same line: a wall joining their axis corners.
    const { walls } = corner()
    const left = wall([10, 0], [10, 5], { justification: 'b' })
    const leftTop = wall([10, 0], [14, 0], { justification: 'a' })
    const all = [...walls, left, leftTop]
    const skeleton = wallAxisSkeleton(all)
    const from = skeleton[0]!.start as P
    const to = skeleton[2]!.start as P
    close(from, [5 - H, H])
    close(to, [10 + H, H])
    const placed = axisDraftToReference(from, to, all)
    close(placed.start, [5, 0])
    close(placed.end, [10, 0])
  })
})
