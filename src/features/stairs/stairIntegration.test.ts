import { describe, expect, it } from 'vitest'
import { measurementsCsvTexts } from '../../i18n/labels'
import type { Level, StairElement } from '../../types/document'
import { buildBuildingModel } from '../building/model'
import { createStairElement } from '../documents/elements'
import { measurementsToCsv } from '../measurements/csv'
import { computeBuildingMeasurements } from '../measurements/measurements'

const level = (id: string, elevation: number, height = 2700): Level => ({
  id,
  name: id === 'n0' ? 'Rez-de-chaussée' : 'Étage 1',
  elevation,
  height,
  slabThickness: 200,
})
const GROUND = level('n0', 0)
const UPPER = level('n1', 2700)

const stairOn = (shape: StairElement['shape'], lengths: { length: number; length2?: number; gap?: number }) => ({
  ...createStairElement('Escalier 1', shape, 0, 0, lengths),
  levelId: 'n0',
})

describe('métrés des escaliers', () => {
  it('2 700 mm : 15 contremarches de 180 mm, 14 girons de 250 mm, emmarchement 1000 mm', () => {
    const building = computeBuildingMeasurements({
      elements: [stairOn('straight', { length: 3500 })],
      levels: [GROUND, UPPER],
    })
    const [stair] = building.total.stairs
    expect(stair).toMatchObject({
      risers: 15,
      treads: 14,
      riserHeight: 180,
      treadDepth: 250,
      width: 1000,
      status: 'ok',
    })
  })

  it('trop court : 3500 mm nécessaires', () => {
    const building = computeBuildingMeasurements({
      elements: [stairOn('straight', { length: 3000 })],
      levels: [GROUND, UPPER],
    })
    expect(building.total.stairs[0]).toMatchObject({ status: 'too-short', requiredRun: 3500 })
  })

  it('niveau du dessus supprimé : l’escalier reste, sans marches', () => {
    const building = computeBuildingMeasurements({
      elements: [stairOn('straight', { length: 3500 })],
      levels: [GROUND],
    })
    expect(building.total.stairs[0]).toMatchObject({ status: 'no-level-above', risers: null })
  })

  it('CSV : tableau « Escaliers » avec les remarques', () => {
    const elements = [stairOn('straight', { length: 3500 }), { ...stairOn('l', { length: 1000, length2: 1000 }), name: 'Escalier 2' }]
    const building = computeBuildingMeasurements({ elements, levels: [GROUND, UPPER] })
    const csv = measurementsToCsv(building, measurementsCsvTexts)
    expect(csv).toContain('Escaliers')
    expect(csv).toContain('Rez-de-chaussée;Escalier 1;Droit;100;15;18;14;25;')
    expect(csv).toContain('Escalier 2;En L;100;15;18;14;14,3;Trop court : 350 cm nécessaires')
  })
})

describe('escalier en 3D', () => {
  const doc = (stair: StairElement) => ({ elements: [stair], levels: [GROUND, UPPER] })

  it('droit : 14 marches qui montent de 180 mm chacune', () => {
    const model = buildBuildingModel(doc(stairOn('straight', { length: 3500 })))
    expect(model.steps).toHaveLength(14)
    const tops = model.steps.map((s) => s.size.y)
    expect(tops[0]).toBe(180)
    expect(tops[13]).toBe(2520)
    tops.slice(1).forEach((top, i) => expect(top - tops[i]).toBeCloseTo(180))
    expect(model.steps.every((s) => s.size.x === 1000 && s.size.z === 250)).toBe(true)
    expect(model.bounds!.max.y).toBe(2520)
  })

  it('en L : un palier compte pour une marche, la dernière arrive à hauteur du plancher du dessus', () => {
    const model = buildBuildingModel(doc(stairOn('l', { length: 1750, length2: 1750 })))
    expect(model.steps).toHaveLength(15) // 14 girons + le palier
    expect(Math.max(...model.steps.map((s) => s.size.y))).toBeCloseTo(2700)
  })

  it('suit la position et la rotation de l’escalier', () => {
    const base = stairOn('straight', { length: 3500 })
    const turned = buildBuildingModel(doc({ ...base, x: 1000, y: 2000, rotation: 90 }))
    expect(turned.steps[0].rotationY).toBeCloseTo(-Math.PI / 2)
    expect(turned.steps[0].sourceId).toBe(base.id)
  })

  it('sans niveau au-dessus : pas de marches', () => {
    const model = buildBuildingModel({ elements: [stairOn('straight', { length: 3500 })], levels: [GROUND] })
    expect(model.steps).toHaveLength(0)
  })

  it('un escalier masqué n’apparaît pas', () => {
    expect(buildBuildingModel(doc({ ...stairOn('straight', { length: 3500 }), hidden: true })).steps).toHaveLength(0)
  })
})

