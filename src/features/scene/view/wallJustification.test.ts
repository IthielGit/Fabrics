/**
 * Murs tracés « face extérieure sur le trait » (correctif du 2026-12-04) : Fabrics les lit à leur axe
 * (vue, métrés) et remet leur trait quand il les réécrit.
 */
import { WallNode } from '@pascal-app/core'
import { describe, expect, it } from 'vitest'
import type { CanvasElement, FabricsDocument, WallElement } from '../../../types/document'
import { computeBuildingMeasurements } from '../../measurements/measurements'
import { fabricsToScene } from '../migrate/fromFabrics'
import { rebuildScene } from '../sceneBinding'
import type { PlanScene, SceneNodeData } from '../sceneTypes'
import { settleScene } from '../settle'
import { sceneToFabricsView } from './toFabricsView'
import { wallAxisOf, wallAxisOffset, wallLineFromAxis } from './wallJustification'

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

/** Un mur de Pascal de 2000 mm, trait de (0 ; 0) à (2 ; 0), 220 mm, corps côté `a` (vers +z). */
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
    expect(wallAxisOffset({ thickness: 0.22, justification: 'a' })).toBeCloseTo(0.11, 12)
    expect(wallAxisOffset({ thickness: 0.22, justification: 'b' })).toBeCloseTo(-0.11, 12)
    expect(wallAxisOffset({ thickness: 0.22 })).toBe(0)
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
    const view = sceneToFabricsView(withJustifiedWall())
    const wall = view.elements.find((el) => el.id === 'wall_j1') as WallElement
    expect(wall.points).toEqual([0, 110, 2000, 110])
    const measured = computeBuildingMeasurements(view).levels[0].measurements.walls.find((w) => w.id === 'wall_j1')!
    expect(measured.length).toBe(2000)
  })

  it('un mur modifié dans Fabrics garde son trait (pas de décalage d’une demi-épaisseur)', () => {
    const scene = withJustifiedWall()
    const view = sceneToFabricsView(scene)
    // Fabrics allonge le mur de 500 mm (son axe) : le trait doit suivre, sans se déplacer de côté.
    const edited: FabricsDocument = {
      ...view,
      elements: view.elements.map((el) =>
        el.id === 'wall_j1' ? ({ ...el, points: [0, 110, 2500, 110] } as CanvasElement) : el,
      ),
    }
    const rebuilt = rebuildScene(scene, view, edited)
    const node = rebuilt.nodes.wall_j1
    expect(node.justification).toBe('a')
    const [sx, sz] = node.start as [number, number]
    const [ex, ez] = node.end as [number, number]
    expect(sx).toBeCloseTo(0, 9)
    expect(sz).toBeCloseTo(0, 9)
    expect(ex).toBeCloseTo(2.5, 9)
    expect(ez).toBeCloseTo(0, 9)
  })

  it('un mur non modifié reste tel quel', () => {
    const scene = withJustifiedWall()
    const view = sceneToFabricsView(scene)
    const changed: FabricsDocument = { ...view, page: { ...view.page, background: '#fafafa' } }
    expect(rebuildScene(scene, view, changed).nodes.wall_j1.start).toEqual([0, 0])
  })
})
