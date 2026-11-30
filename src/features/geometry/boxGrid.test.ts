import { describe, expect, it } from 'vitest'
import { seededRandom } from '../testing/planGenerator'
import { boxesTouch, createBoxGrid, type Box } from './boxGrid'

/** Réponse de référence : toutes les boîtes, une par une. */
const bruteForce = (boxes: readonly Box[], box: Box) => boxes.flatMap((other, index) => (boxesTouch(box, other) ? [index] : []))

describe('grille de boîtes', () => {
  it('donne exactement les mêmes boîtes, dans le même ordre, qu’une comparaison à toutes', () => {
    const random = seededRandom(7)
    const boxes: Box[] = Array.from({ length: 400 }, () => {
      const x = random() * 50_000
      const y = random() * 30_000
      return { minX: x, minY: y, maxX: x + random() * 3000, maxY: y + random() * 200 }
    })
    const grid = createBoxGrid(boxes)
    for (const box of boxes) expect(grid.query(box)).toEqual(bruteForce(boxes, box))
    // Zones hors de l'ensemble, ou qui le couvrent entier.
    for (const box of [
      { minX: -1000, minY: -1000, maxX: -10, maxY: -10 },
      { minX: -1, minY: -1, maxX: 1e6, maxY: 1e6 },
      { minX: 25_000, minY: 15_000, maxX: 25_000, maxY: 15_000 },
    ]) {
      expect(grid.query(box)).toEqual(bruteForce(boxes, box))
    }
  })

  it('bords qui se touchent comptés, ensemble vide, boîtes toutes au même point', () => {
    const touching = [
      { minX: 0, minY: 0, maxX: 10, maxY: 10 },
      { minX: 10, minY: 0, maxX: 20, maxY: 10 },
    ]
    expect(createBoxGrid(touching).query(touching[0])).toEqual([0, 1])
    expect(createBoxGrid([]).query({ minX: 0, minY: 0, maxX: 1, maxY: 1 })).toEqual([])
    const same = [0, 1, 2].map(() => ({ minX: 5, minY: 5, maxX: 5, maxY: 5 }))
    expect(createBoxGrid(same).query({ minX: 5, minY: 5, maxX: 5, maxY: 5 })).toEqual([0, 1, 2])
  })
})
