/**
 * Une seule surface par pièce (M24 ter A1, audit P1.3) : l'étiquette du plan affichait la surface à l'axe
 * des murs (Séjour 34,17 m²) pendant que les Métrés affichaient le sol intérieur (31,85 m²). Ces tests
 * échouent si l'un des consommateurs (étiquettes de l'éditeur, panneau Métrés, plans exportés) calcule
 * ou choisit sa surface ailleurs que dans `roomArea.ts`.
 */
import { readFileSync } from 'node:fs'
import { roomAreaShown } from '@fabrics/core'
import { describe, expect, it } from 'vitest'
import { EXECUTION_LABELS } from '../../i18n/labels'
import type { FabricsDocument, RoomAreaMode, RoomElement } from '../../types/document'
import { levelAnnotations } from '../dimensioning/levelAnnotations'
import { createExamplePlanProject } from '../documents/createProject'
import { fabricsToScene } from '../scene/migrate/fromFabrics'
import { settleScene } from '../scene/settle'
import { readPlan } from '../scene/view/planReading'
import { formatArea, formatAreaShort } from '../units/format'
import { computeBuildingMeasurements } from './measurements'
import { ROOM_AREA_MODES, roomAreaIn, roomAreaModeOf, roomAreaReadings, roomAreasByZone } from './roomArea'

const NOW = new Date('2026-11-17T00:00:00Z')
const M2 = 1_000_000

/** Le projet d'exemple tel que l'éditeur le lit : passé par la scène (contours de pièces à l'axe des murs). */
function examplePlan(mode?: RoomAreaMode): FabricsDocument {
  const project = createExamplePlanProject(NOW)
  const document = readPlan(settleScene(fabricsToScene(project.document).scene))
  return mode ? { ...document, plan: { ...document.plan!, areaMode: mode } } : document
}

function roomNamed(document: FabricsDocument, name: string): RoomElement {
  const room = document.elements.find((el): el is RoomElement => el.type === 'room' && el.name === name)
  if (!room) throw new Error(`pièce ${name} introuvable`)
  return room
}

/** Ce que le panneau Métrés affiche pour chaque pièce (mm²), par identifiant de pièce. */
function panelAreas(document: FabricsDocument): Map<string, number> {
  const mode = roomAreaModeOf(document.plan)
  const building = computeBuildingMeasurements(document)
  return new Map(roomAreaReadings(building, document.elements).map((r) => [r.roomId, roomAreaIn(r.areas, mode)]))
}

/** Ce que l'étiquette de chaque pièce affiche dans l'éditeur (m²), par identifiant de pièce. */
function labelAreas(document: FabricsDocument): Map<string, number> {
  const byZone = roomAreasByZone(computeBuildingMeasurements(document), document)
  const shown = Object.fromEntries(Object.entries(byZone).map(([zoneId, { area }]) => [zoneId, { area, convention: 'x' }]))
  const out = new Map<string, number>()
  for (const room of document.elements) {
    if (room.type !== 'room') continue
    // Repli (surface du contour, sans convention) : jamais utilisé quand l'application fournit les surfaces.
    const value = roomAreaShown(shown, room.zoneId!, Number.NaN)
    expect(value.convention, `étiquette de ${room.name} sans surface fournie`).not.toBeNull()
    out.set(room.id, value.area)
  }
  return out
}

describe('surface d’une pièce (M24 ter A1)', () => {
  it('donne les surfaces de l’audit : Séjour 31,85 m² intérieur, 34,17 m² à l’axe', () => {
    const document = examplePlan()
    const reading = roomAreaReadings(computeBuildingMeasurements(document), document.elements).find(
      (r) => r.roomId === roomNamed(document, 'Séjour').id,
    )!
    expect(reading.areas.interior / M2).toBeCloseTo(31.85, 2)
    expect(reading.areas.axis / M2).toBeCloseTo(34.17, 2)
    expect(roomAreaModeOf(document.plan)).toBe('interior')
  })

  it('chaque pièce de la scène a une zone et une surface fournie à l’éditeur', () => {
    const project = createExamplePlanProject(NOW)
    const scene = settleScene(fabricsToScene(project.document).scene)
    const document = readPlan(scene)
    const byZone = roomAreasByZone(computeBuildingMeasurements(document), document)
    const zones = Object.values(scene.nodes).filter((node) => node.type === 'zone')
    expect(zones.length).toBeGreaterThan(0)
    for (const zone of zones) expect(byZone[zone.id], `zone ${zone.id}`).toBeDefined()
  })

  for (const mode of ROOM_AREA_MODES) {
    it(`convention « ${mode} » : l’étiquette et les Métrés ne peuvent pas diverger`, () => {
      const document = examplePlan(mode)
      const panel = panelAreas(document)
      const labels = labelAreas(document)
      expect(labels.size).toBe(panel.size)
      for (const [roomId, area] of panel) expect(labels.get(roomId)).toBeCloseTo(area / M2, 9)
    })

    it(`convention « ${mode} » : les plans exportés (Client et Exécution) écrivent la même surface`, () => {
      const document = examplePlan(mode)
      const panel = panelAreas(document)
      for (const version of ['client', 'execution'] as const) {
        for (const level of document.levels ?? []) {
          const { labels } = levelAnnotations(document, level.id, version, EXECUTION_LABELS)
          for (const room of document.elements) {
            if (room.type !== 'room' || room.levelId !== level.id) continue
            const label = labels.find((l) => l.id === `room-${room.id}`)
            expect(label?.lines, `${version} ${room.name}`).toContain(formatAreaShort(panel.get(room.id)!))
          }
        }
      }
    })
  }

  it('B1 : les étiquettes écrivent la surface au dixième, les Métrés gardent deux décimales', () => {
    const document = examplePlan('interior')
    const sejour = panelAreas(document).get(roomNamed(document, 'Séjour').id)!
    expect(formatArea(sejour)).toBe('31,85 m²')
    expect(formatAreaShort(sejour)).toBe('31,9 m²')
    const { labels } = levelAnnotations(document, roomNamed(document, 'Séjour').levelId!, 'client', EXECUTION_LABELS)
    expect(labels.find((l) => l.id === `room-${roomNamed(document, 'Séjour').id}`)?.lines).toContain('31,9 m²')
  })

  it('l’axe des murs et l’intérieur diffèrent bien (sinon les tests ci-dessus ne prouvent rien)', () => {
    const sejourArea = (mode: RoomAreaMode) => {
      const document = examplePlan(mode)
      return panelAreas(document).get(roomNamed(document, 'Séjour').id)!
    }
    expect(sejourArea('axis') - sejourArea('interior')).toBeGreaterThan(M2)
  })
})

/**
 * Garde : les affichages de la surface d'une pièce dans l'éditeur lisent la surface fournie par
 * l'application (`useRoomAreas`), jamais un calcul de polygone à eux.
 */
describe('affichages de la surface d’une pièce', () => {
  const READERS: Record<string, RegExp> = {
    'packages/viewer/src/ui/components/rooms/room-labels.tsx': /useRoomAreaText/,
    'packages/viewer/src/ui/components/rooms/viewer-rooms.tsx': /useRoomAreaText/,
    'packages/viewer/src/ui/components/viewer-scene-header.tsx': /roomAreaShown/,
    'packages/editor/src/components/ui/panels/room-panel.tsx': /useRoomAreaShown/,
    'packages/nodes/src/zone/contextual-dimensions.ts': /roomAreaShown/,
  }
  for (const [file, reader] of Object.entries(READERS)) {
    it(file, () => {
      const source = readFileSync(file, 'utf8')
      expect(source).toMatch(reader)
      expect(source).not.toMatch(/formatRoomArea\(\s*(entry|room)\.area/)
      expect(source).not.toMatch(/formatAreaLabel\(\s*(room\.area|area\(\[)/)
    })
  }
  it('les étiquettes des plans exportés passent par roomArea.ts', () => {
    for (const file of [
      'src/features/dimensioning/clientDimensions.ts',
      'src/features/dimensioning/executionDimensions.ts',
      'src/features/export/dxfPlan.ts',
    ]) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).toMatch(/roomArea/)
      expect(source, file).not.toMatch(/formatArea(Short)?\(\s*(measure\.netArea|measure\.area|polygonArea\(room)/)
    }
  })
})
