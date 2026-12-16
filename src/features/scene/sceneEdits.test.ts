import { describe, expect, it } from 'vitest'
import { createPlanProject } from '../documents/createProject'
import type { WallElement } from '../../types/document'
import { legacyPlanScene } from './migrate/legacyPlan'
import { withPlanSettings, withRoomOutline, withWallPointMoved, withWallsMaterial } from './sceneEdits'
import { readPlan } from './view/planReading'

function planWith(elements: unknown[]) {
  const project = createPlanProject('Plan')
  const levelId = project.document.levels![0]!.id
  const base = { x: 0, y: 0, rotation: 0, opacity: 1, locked: false, hidden: false, levelId }
  return legacyPlanScene({
    ...project.document,
    elements: elements.map((el) => ({ ...base, ...(el as object) })) as never,
  })
}

const wall = (id: string, points: number[]) => ({
  id,
  name: '',
  type: 'wall',
  points,
  thickness: 200,
  height: 2500,
  fill: '#cccccc',
})

describe('modifications écrites dans la scène (U5a)', () => {
  it('range les réglages du plan sur le bâtiment, relus à l’identique en mm', () => {
    const scene = planWith([])
    const next = withPlanSettings(scene, { gridSize: 200, takeoff: { thresholds: { plaster: 500_000 } } })
    const plan = readPlan(next).plan!
    expect(plan.gridSize).toBe(200)
    expect(plan.takeoff?.thresholds?.plaster).toBe(500_000)
    expect(withPlanSettings(next, { gridSize: 200 })).toBe(next)
  })

  it('enregistre puis retire le filigrane des PDF (M24 sexies)', () => {
    const scene = planWith([])
    const watermark = { image: 'data:image/png;base64,AAAA', enabled: true, size: 'large' as const, opacity: 0.2 }
    const next = withPlanSettings(scene, { watermark })
    expect(readPlan(next).plan?.watermark).toEqual(watermark)
    const removed = withPlanSettings(next, { watermark: undefined })
    expect(readPlan(removed).plan).not.toHaveProperty('watermark')
    expect(readPlan(removed).plan?.gridSize).toBe(readPlan(scene).plan?.gridSize)
  })

  it('déplace un sommet partagé par deux côtés d’un mur', () => {
    const scene = planWith([wall('w1', [0, 0, 4000, 0, 4000, 3000])])
    const next = withWallPointMoved(scene, 'w1', 1, { x: 4100, y: 0 })
    const moved = readPlan(next).elements.find((el) => el.id === 'w1') as WallElement
    expect(moved.points).toEqual([0, 0, 4100, 0, 4000, 3000])
    expect(withWallPointMoved(scene, 'absent', 0, { x: 0, y: 0 })).toBe(scene)
  })

  it('redessine le contour d’une pièce', () => {
    const scene = planWith([{ id: 'r1', name: 'Séjour', type: 'room', points: [0, 0, 3000, 0, 3000, 3000, 0, 3000] }])
    const next = withRoomOutline(scene, 'r1', [0, 0, 2800, 0, 2800, 2800, 0, 2800])
    const room = readPlan(next).elements.find((el) => el.id === 'r1') as { points: number[] }
    expect(room.points).toEqual([0, 0, 2800, 0, 2800, 2800, 0, 2800])
  })
})

describe('nord du plan (B6)', () => {
  it('est rangé sur le site et relu en degrés', () => {
    const scene = planWith([])
    const next = withPlanSettings(scene, { northAngle: 90 })
    const site = Object.values(next.nodes).find((node) => node.type === 'site')!
    expect(site.northRotation).toBeCloseTo(Math.PI / 2, 12)
    expect(readPlan(next).plan!.northAngle).toBe(90)
    expect(withPlanSettings(next, { northAngle: 90 })).toBe(next)
    const back = withPlanSettings(next, { northAngle: 0 })
    expect(Object.values(back.nodes).find((node) => node.type === 'site')!.northRotation).toBeUndefined()
    expect(readPlan(back).plan!.northAngle).toBe(0)
  })
})

describe('withWallsMaterial (« Tout corriger… », M24 ter B2)', () => {
  it('donne le matériau aux murs choisis, sans toucher à leur épaisseur ni aux autres', () => {
    const scene = planWith([wall('w1', [0, 0, 4000, 0]), wall('w2', [0, 0, 0, 3000]), wall('w3', [4000, 0, 4000, 3000])])
    const next = withWallsMaterial(scene, ['w1', 'w2'], 'brick')
    const walls = readPlan(next).elements.filter((el): el is WallElement => el.type === 'wall')
    const byId = new Map(walls.map((w) => [w.id, w]))
    expect(byId.get('w1')!.material).toBe('brick')
    expect(byId.get('w2')!.material).toBe('brick')
    expect(byId.get('w3')!.material).toBeUndefined()
    expect(byId.get('w1')!.thickness).toBe(200)
    // Une seule nouvelle scène : une seule étape d'annulation ; rien à faire, rien ne change.
    expect(withWallsMaterial(next, ['w1', 'w2'], 'brick')).toBe(next)
  })

  it('un mur dessiné dans l’éditeur reçoit une composition d’une couche à sa propre épaisseur', () => {
    const scene = planWith([wall('w1', [0, 0, 4000, 0])])
    const native = Object.values(scene.nodes).find((node) => node.type === 'wall')!
    // Mur natif : sans `metadata.fabrics`.
    const nativeScene = { ...scene, nodes: { ...scene.nodes, [native.id]: { ...native, metadata: {}, thickness: 0.15 } } }
    const next = withWallsMaterial(nativeScene, [native.id], 'masonry')
    const layers = (next.nodes[native.id]!.assembly as { layers: { material: string; thickness: number }[] }).layers
    expect(layers).toEqual([expect.objectContaining({ material: 'cmu', thickness: 0.15, core: true })])
    const read = readPlan(next).elements.find((el) => el.type === 'wall') as WallElement
    expect(read.material).toBe('masonry')
  })
})
