import { describe, expect, it } from 'vitest'
import { createExamplePlanProject, createLargeHouseProject } from '../documents/createProject'
import { fabricsToScene } from './migrate/fromFabrics'
import { slabEdgeBands } from './slabEdges'

const NOW = new Date('2026-12-16T10:00:00Z')
const nodesOf = (document: Parameters<typeof fabricsToScene>[0]) =>
  fabricsToScene(document).scene.nodes as unknown as Parameters<typeof slabEdgeBands>[0]

const level = { id: 'level_a', type: 'level', height: 2.7, metadata: { fabrics: { slabThickness: 0.2 } } }
const wall = (extra: Record<string, unknown> = {}) => ({
  id: 'wall_a',
  type: 'wall',
  parentId: 'level_a',
  start: [0, 0],
  end: [4, 0],
  thickness: 0.2,
  height: 2.5,
  metadata: { fabrics: { id: 'w' } },
  ...extra,
})

describe('nez de dalle des plans venus de Fabrics (3D seulement)', () => {
  it('comble le vide entre le haut du mur et le haut du niveau', () => {
    expect(slabEdgeBands({ level_a: level, wall_a: wall() })).toEqual([
      { wallId: 'wall_a', levelId: 'level_a', start: [0, 0], end: [4, 0], thickness: 0.2, bottom: 2.5, top: 2.7 },
    ])
  })

  it('laisse un muret, un mur pleine hauteur et un mur qui ne vient pas de Fabrics', () => {
    expect(slabEdgeBands({ level_a: level, wall_a: wall({ height: 1 }) })).toEqual([])
    expect(slabEdgeBands({ level_a: level, wall_a: wall({ height: 2.7 }) })).toEqual([])
    expect(slabEdgeBands({ level_a: level, wall_a: wall({ metadata: {} }) })).toEqual([])
    expect(slabEdgeBands({ level_a: level, wall_a: wall({ visible: false }) })).toEqual([])
    expect(slabEdgeBands({ level_a: level, wall_a: wall({ curveOffset: 0.5 }) })).toEqual([])
  })

  it('dessine les nez de dalle de chaque étage des maisons R+1 et R+3', () => {
    for (const project of [createExamplePlanProject(NOW), createLargeHouseProject(NOW)]) {
      const nodes = nodesOf(project.document)
      const bands = slabEdgeBands(nodes)
      const levelsWithBands = new Set(bands.map((b) => b.levelId))
      const levels = Object.values(nodes).filter((n) => n.type === 'level')
      expect(levelsWithBands.size).toBe(levels.length)
      for (const band of bands) expect(band.top - band.bottom).toBeCloseTo(0.2, 6)
    }
  })
  it('ne modifie pas les données de la scène (affichage seulement)', () => {
    const nodes = nodesOf(createLargeHouseProject(NOW).document)
    const before = JSON.stringify(nodes)
    slabEdgeBands(nodes)
    expect(JSON.stringify(nodes)).toBe(before)
  })
})
