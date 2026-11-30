/**
 * Épreuve « petit immeuble R+3 » (M24, 24.4) : valeurs calculées à la main dans
 * `fixtures/IMM-01/spec.json`, vérifiées sur le plan passé par la scène Pascal.
 */
import { describe, expect, it } from 'vitest'
import { computeBuildingMeasurements } from '../../measurements/measurements'
import { computeQuantities, sumQuantity } from '../../measurements/quantities/quantitySet'
import { metresWarnings } from '../../measurements/warnings'
import { settleScene } from '../settle'
import { sceneToFabricsView } from '../view/toFabricsView'
import { building01, spec } from './fixtureDocuments'
import { fabricsToScene } from './fromFabrics'

const m2 = (mm2: number) => Math.round(mm2 / 1e4) / 100
const m3 = (mm3: number) => Math.round(mm3 / 1e6) / 1000

describe('IMM-01 (petit immeuble R+3) passé par la scène Pascal', () => {
  const s = spec('IMM-01')
  const scene = settleScene(fabricsToScene(building01()).scene)
  const doc = sceneToFabricsView(scene)
  const building = computeBuildingMeasurements(doc)
  const e = s.expected

  it('quatre niveaux, chacun avec les mêmes pièces, murs et ouvertures', () => {
    expect(building.levels).toHaveLength(4)
    for (const { level, measurements: m } of building.levels) {
      for (const room of e.perLevel.rooms) {
        const found = m.rooms.find((r) => r.name === room.name)!
        expect(m2(found.area), `${level.name} ${room.name}`).toBe(room.area_m2)
        expect(found.perimeter, `${level.name} ${room.name}`).toBe(room.perimeter_mm)
      }
      expect(m2(m.totals.roomArea), level.name).toBe(e.perLevel.roomsTotal_m2)
      const env = m.walls.find((w) => w.name === 'ENV')!
      expect([env.length, m2(env.wallArea), m2(env.openingsArea), m2(env.netArea)], level.name).toEqual([
        e.perLevel.walls.ENV.axisLength_mm, e.perLevel.walls.ENV.grossArea_m2, e.perLevel.walls.ENV.openingsArea_m2, e.perLevel.walls.ENV.netArea_m2,
      ])
      const mit = m.walls.find((w) => w.name === 'MIT')!
      expect([mit.length, m2(mit.wallArea)], level.name).toEqual([e.perLevel.walls.MIT.axisLength_mm, e.perLevel.walls.MIT.grossArea_m2])
      expect(m.openings.filter((o) => o.kind === 'door')).toHaveLength(e.perLevel.openings.doors)
      expect(m.openings.filter((o) => o.kind === 'window')).toHaveLength(e.perLevel.openings.windows)
    }
  })

  it('totaux du bâtiment = 4 × un niveau', () => {
    const t = building.total.totals
    expect(m2(t.roomArea)).toBe(e.building.roomsTotal_m2)
    expect(t.wallLength).toBe(e.building.wallsAxisLength_mm)
    expect(m2(t.openingsArea)).toBe(e.building.openingsTotal_m2)
  })

  it('volumes des murs et dalles découpées par les murs du dessous', () => {
    const { geometric, takeoff } = computeQuantities({ document: doc, scene })
    const walls = (name: string) => doc.elements.filter((el) => el.type === 'wall' && el.name === name).map((el) => el.id)
    const volume = (code: 'wall.netVolume', ids: string[]) => geometric.filter((q) => q.code === code && ids.includes(q.elementIds[0])).reduce((sum, q) => sum + q.value, 0)
    expect(m3(volume('wall.netVolume', walls('ENV')))).toBe(e.building.envVolumeNet_m3)
    expect(m3(volume('wall.netVolume', walls('MIT')))).toBe(e.building.mitVolume_m3)
    for (const list of [geometric, takeoff]) {
      expect(m2(sumQuantity(list, 'slab.area'))).toBe(e.slabs.total.area_m2)
      expect(m3(sumQuantity(list, 'slab.volume'))).toBe(e.slabs.total.volume_m3)
    }
  })

  it('aucun avertissement sauf le matériau que la fixture ne donne pas', () => {
    const warnings = metresWarnings(doc, building)
    expect(warnings.filter((w) => w.kind !== 'wallNoMaterial')).toEqual([])
  })
})
