import { describe, expect, test } from 'vitest'
import { type AnyNode, DoorNode, LevelNode, WallNode, WindowNode } from '@fabrics/core'
import { resolveOpeningDimensionDocumentation } from './opening-documentation'

const FOOT = 0.3048

function fixture(levelNumber = 0) {
  const level = LevelNode.parse({
    id: 'level_main',
    level: levelNumber,
    children: ['wall_main'],
  })
  const wall = WallNode.parse({
    id: 'wall_main',
    parentId: level.id,
    children: ['door_a', 'door_b', 'window_a', 'window_b'],
    start: [0, 0],
    end: [10, 0],
    thickness: 0.2,
    frontSide: 'exterior',
    backSide: 'interior',
  })
  const doorA = DoorNode.parse({
    id: 'door_a',
    parentId: wall.id,
    wallId: wall.id,
    position: [3, 3.5 * FOOT, 0],
    width: 3 * FOOT,
    height: 7 * FOOT,
  })
  const doorB = DoorNode.parse({
    id: 'door_b',
    parentId: wall.id,
    wallId: wall.id,
    position: [6, 3.5 * FOOT, 0],
    width: 3 * FOOT,
    height: 7 * FOOT,
  })
  const windowA = WindowNode.parse({
    id: 'window_a',
    parentId: wall.id,
    wallId: wall.id,
    position: [2, 5 * FOOT, 0],
    width: 4 * FOOT,
    height: 4 * FOOT,
  })
  const windowB = WindowNode.parse({
    id: 'window_b',
    parentId: wall.id,
    wallId: wall.id,
    position: [8, 5 * FOOT, 0],
    width: 4 * FOOT,
    height: 4 * FOOT,
  })
  const nodes = Object.fromEntries(
    [level, wall, doorA, doorB, windowA, windowB].map((node) => [node.id, node]),
  ) as Record<string, AnyNode>

  return { doorA, doorB, level, nodes, wall, windowA, windowB }
}

describe('opening construction documentation', () => {
  test('resolves explicit opening dimension documentation without inventing missing values', () => {
    const { doorA, windowA } = fixture()
    const roughDoor = DoorNode.parse({
      ...doorA,
      dimensionReference: 'rough-opening',
      roughOpeningWidth: 3.1 * FOOT,
      roughOpeningHeight: 7.1 * FOOT,
    })
    const missingRoughDoor = DoorNode.parse({
      ...doorA,
      id: 'door_missing_ro',
      dimensionReference: 'rough-opening',
    })
    const masonryWindow = WindowNode.parse({
      ...windowA,
      constructionType: 'masonry',
      masonryOpeningWidth: 4.25 * FOOT,
      masonryOpeningHeight: 4.25 * FOOT,
    })

    expect(resolveOpeningDimensionDocumentation(roughDoor)).toMatchObject({
      constructionType: 'framed',
      reference: 'rough-opening',
      locationPolicy: 'centerline',
      prefix: 'RO',
      verified: true,
      width: 3.1 * FOOT,
    })
    expect(resolveOpeningDimensionDocumentation(missingRoughDoor)).toMatchObject({
      reference: 'rough-opening',
      prefix: 'RO',
      verified: false,
      width: null,
    })
    expect(resolveOpeningDimensionDocumentation(masonryWindow)).toMatchObject({
      constructionType: 'masonry',
      reference: 'masonry-opening',
      locationPolicy: 'edge-to-edge',
      prefix: 'MO',
      verified: true,
      width: 4.25 * FOOT,
    })
  })
})
