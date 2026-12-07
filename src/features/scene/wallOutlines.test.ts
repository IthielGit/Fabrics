import { describe, expect, it } from 'vitest'
import { createWallElement } from '../documents/elements'
import { visibleFacesLength, wallOutlines } from './wallOutlines'

const wall = (points: number[], thickness = 200) => createWallElement('', points, thickness, 2700)
const areaOf = (outlines: ReturnType<typeof wallOutlines>, id: string) =>
  outlines.get(id)!.sides.reduce((sum, side) => sum + side.area, 0)

// U5c (A2) : les métrés lisent les angles et raccords du moteur, comme la 3D.
describe('contours des murs (moteur)', () => {
  it('un angle en L : coupe d’onglet, surface et faces inchangées par rapport à l’axe', () => {
    const a = wall([0, 0, 6000, 0])
    const b = wall([6000, 0, 6000, 4000])
    const outlines = wallOutlines([a, b])
    expect(areaOf(outlines, a.id)).toBeCloseTo(6000 * 200, 6)
    expect(visibleFacesLength(outlines.get(a.id)!)).toBeCloseTo(12000, 6)
    expect(outlines.get(a.id)!.sides[0]!.polygon.some((p) => p.x === 6100)).toBe(true)
  })

  it('un mur qui se termine sur l’axe d’un autre s’arrête à sa face et la recouvre', () => {
    const through = wall([0, 0, 6000, 0])
    const branch = wall([3000, 4000, 3000, 0])
    const outlines = wallOutlines([through, branch])
    expect(areaOf(outlines, branch.id)).toBeCloseTo((4000 - 100) * 200, 6)
    expect(visibleFacesLength(outlines.get(branch.id)!)).toBeCloseTo(2 * 3900, 6)
    expect(outlines.get(through.id)!.coveredFace).toBeCloseTo(200, 6)
    expect(areaOf(outlines, through.id)).toBeCloseTo(6000 * 200, 6)
  })

  it('un raccord en biais est lui aussi arrêté à la face', () => {
    const through = wall([0, 0, 6000, 0])
    const branch = wall([3000, 3000, 3500, 0])
    const outlines = wallOutlines([through, branch])
    expect(areaOf(outlines, branch.id)).toBeLessThan(Math.hypot(500, 3000) * 200 - 1000)
  })

  it('un mur qui s’arrête avant l’autre n’est pas raccordé', () => {
    const through = wall([0, 0, 6000, 0])
    const branch = wall([3000, 4000, 3000, 130])
    const outlines = wallOutlines([through, branch])
    expect(areaOf(outlines, branch.id)).toBeCloseTo(3870 * 200, 6)
    expect(outlines.get(through.id)!.coveredFace).toBe(0)
  })

  it('un tracé à plusieurs côtés donne un contour par côté, dans l’ordre', () => {
    const outline = wallOutlines([wall([0, 0, 4000, 0, 4000, 0, 4000, 3000])]).values().next().value!
    expect(outline.sides.map((side) => side.index)).toEqual([0, 2])
  })
})
