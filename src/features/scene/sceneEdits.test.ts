import { describe, expect, it } from 'vitest'
import { createPlanProject } from '../documents/createProject'
import type { WallElement } from '../../types/document'
import { planToScene } from './sceneBinding'
import { withPlanSettings, withRoomOutline, withWallPointMoved } from './sceneEdits'
import { sceneToFabricsView } from './view/toFabricsView'

function planWith(elements: unknown[]) {
  const project = createPlanProject('Plan')
  const levelId = project.document.levels![0]!.id
  const base = { x: 0, y: 0, rotation: 0, opacity: 1, locked: false, hidden: false, levelId }
  return planToScene({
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
    const plan = sceneToFabricsView(next).plan!
    expect(plan.gridSize).toBe(200)
    expect(plan.takeoff?.thresholds?.plaster).toBe(500_000)
    expect(withPlanSettings(next, { gridSize: 200 })).toBe(next)
  })

  it('déplace un sommet partagé par deux côtés d’un mur', () => {
    const scene = planWith([wall('w1', [0, 0, 4000, 0, 4000, 3000])])
    const next = withWallPointMoved(scene, 'w1', 1, { x: 4100, y: 0 })
    const moved = sceneToFabricsView(next).elements.find((el) => el.id === 'w1') as WallElement
    expect(moved.points).toEqual([0, 0, 4100, 0, 4000, 3000])
    expect(withWallPointMoved(scene, 'absent', 0, { x: 0, y: 0 })).toBe(scene)
  })

  it('redessine le contour d’une pièce', () => {
    const scene = planWith([{ id: 'r1', name: 'Séjour', type: 'room', points: [0, 0, 3000, 0, 3000, 3000, 0, 3000] }])
    const next = withRoomOutline(scene, 'r1', [0, 0, 2800, 0, 2800, 2800, 0, 2800])
    const room = sceneToFabricsView(next).elements.find((el) => el.id === 'r1') as { points: number[] }
    expect(room.points).toEqual([0, 0, 2800, 0, 2800, 2800, 0, 2800])
  })
})

describe('nord du plan (B6)', () => {
  it('est rangé sur le site et relu en degrés', () => {
    const scene = planWith([])
    const next = withPlanSettings(scene, { northAngle: 90 })
    const site = Object.values(next.nodes).find((node) => node.type === 'site')!
    expect(site.northRotation).toBeCloseTo(Math.PI / 2, 12)
    expect(sceneToFabricsView(next).plan!.northAngle).toBe(90)
    expect(withPlanSettings(next, { northAngle: 90 })).toBe(next)
    const back = withPlanSettings(next, { northAngle: 0 })
    expect(Object.values(back.nodes).find((node) => node.type === 'site')!.northRotation).toBeUndefined()
    expect(sceneToFabricsView(back).plan!.northAngle).toBe(0)
  })
})
