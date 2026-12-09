/**
 * Murs tracés « face extérieure sur le trait » (correctif du 2026-12-04) : Fabrics les lit à leur axe
 * (vue, métrés) et remet leur trait quand il les réécrit.
 */
import { WallNode } from '@fabrics/core'
import { describe, expect, it } from 'vitest'
import type { CanvasElement, FabricsDocument, WallElement } from '../../../types/document'
import { computeBuildingMeasurements } from '../../measurements/measurements'
import { fabricsToScene } from '../migrate/fromFabrics'
import type { PlanScene, SceneNodeData } from '../sceneTypes'
import { settleScene } from '../settle'
import { readPlan } from './planReading'
import { wallAxisOf, wallLineFromAxis } from './wallJustification'

const LEVEL = 'level_L0'

function emptyPlan(): FabricsDocument {
  return {
    version: 4,
    unit: 'mm',
    page: { width: 42000, height: 29700, background: '#ffffff' },
    levels: [{ id: 'L0', name: 'Rez-de-chaussée', elevation: 0, height: 2700, slabThickness: 200 }],
    elements: [] as CanvasElement[],
  }
}

/** Un mur de Fabrics de 2000 mm, trait de (0 ; 0) à (2 ; 0), 220 mm, corps côté `a` (vers +z). */
function withJustifiedWall(): PlanScene {
  const scene = settleScene(fabricsToScene(emptyPlan()).scene)
  const wall = WallNode.parse({
    id: 'wall_j1', parentId: LEVEL, start: [0, 0], end: [2, 0], thickness: 0.22, justification: 'a', children: [],
  })
  const nodes = { ...scene.nodes, [wall.id]: wall as unknown as SceneNodeData }
  const level = nodes[LEVEL]
  nodes[LEVEL] = { ...level, children: [...(level.children ?? []), wall.id] }
  return settleScene({ nodes, rootNodeIds: scene.rootNodeIds })
}

describe('axe d’un mur tracé face sur le trait', () => {
  it('décalage d’une demi-épaisseur, du côté du corps', () => {
    const axis = wallAxisOf({ start: [0, 0], end: [2, 0], thickness: 0.22, justification: 'a' })
    expect(axis.start[1]).toBeCloseTo(0.11, 12)
    expect(axis.end[0]).toBeCloseTo(2, 12)
  })

  it('aller-retour exact', () => {
    const wall = { start: [1, 2] as [number, number], end: [4, 6] as [number, number], thickness: 0.2, justification: 'b' as const }
    const line = wallLineFromAxis(wallAxisOf(wall), wall)
    expect(line.start[0]).toBeCloseTo(1, 12)
    expect(line.start[1]).toBeCloseTo(2, 12)
    expect(line.end[0]).toBeCloseTo(4, 12)
    expect(line.end[1]).toBeCloseTo(6, 12)
  })

  it('la vue et les métrés lisent le mur à son axe', () => {
    const view = readPlan(withJustifiedWall())
    const wall = view.elements.find((el) => el.id === 'wall_j1') as WallElement
    expect(wall.points).toEqual([0, 110, 2000, 110])
    const measured = computeBuildingMeasurements(view).levels[0].measurements.walls.find((w) => w.id === 'wall_j1')!
    expect(measured.length).toBe(2000)
  })

})
