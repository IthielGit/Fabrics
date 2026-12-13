import { describe, expect, it } from 'vitest'
import { createRoomElement } from '../documents/elements'
import { floorIssueAreas } from './floorIssues'
import type { MetresWarning } from './warnings'

const square = (x: number, y: number, size: number) => [x, y, x + size, y, x + size, y + size, x, y + size]

function areaOf(ring: { x: number; y: number }[]): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

describe('floorIssueAreas', () => {
  it('ne rend rien sans erreur de pièce', () => {
    const room = { ...createRoomElement('Séjour', square(0, 0, 4000)), levelId: 'n1' }
    expect(floorIssueAreas([], [room], 'n1')).toEqual([])
  })

  it('rend la surface exacte d’un manque le long des murs', () => {
    const rings = [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 4000 }, { x: 0, y: 4000 }]]
    const warning: MetresWarning = { kind: 'coverageGap', levelId: 'n1', roomId: 'r', roomName: 'Séjour', area: 400000, wallRef: null, rings }
    expect(floorIssueAreas([warning], [], 'n1')).toEqual([rings])
    expect(floorIssueAreas([warning], [], 'n2')).toEqual([])
  })

  it('rend seulement la partie commune de deux pièces qui se recouvrent', () => {
    const a = { ...createRoomElement('A', square(0, 0, 4000)), levelId: 'n1' }
    const b = { ...createRoomElement('B', square(3000, 0, 4000)), levelId: 'n1' }
    const warning: MetresWarning = { kind: 'roomOverlap', levelId: 'n1', roomIds: [a.id, b.id], roomNames: ['A', 'B'] }
    const areas = floorIssueAreas([warning], [a, b], 'n1')
    expect(areas).toHaveLength(1)
    expect(areaOf(areas[0][0])).toBeCloseTo(1000 * 4000, -2)
  })

  it('rend toute la pièce dont le contour se croise', () => {
    const room = { ...createRoomElement('Bureau', [0, 0, 1000, 1000, 1000, 0, 0, 1000]), levelId: 'n1' }
    const warning: MetresWarning = { kind: 'roomSelfIntersecting', levelId: 'n1', roomId: room.id, roomName: 'Bureau' }
    expect(floorIssueAreas([warning], [room], 'n1')).toHaveLength(1)
  })
})
