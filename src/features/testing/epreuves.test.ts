/**
 * Épreuves de M24 (24.4) : chaque plan d'essai traverse toute la chaîne — scène Pascal, métrés,
 * onglet Contrôles, sauvegarde puis restauration (mêmes métrés), export IFC accepté par le contrôle
 * d'import. Les IFC d'exemple de Pascal (tests locaux seulement, leur README l'exige) passent le
 * contrôle avant lecture.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import rdc from '../../../fixtures/ROOMIT-RDC/spec.json'
import r1 from '../../../fixtures/ROOMIT-R1/spec.json'
import type { FabricsDocument, Project } from '../../types/document'
import { buildBackup, readBackup } from '../backup/backup'
import { buildFabricsIfc } from '../ifc/exportIfc'
import { guardIfcFile } from '../imports/fileGuard'
import { countByGroup, planControls } from '../measurements/controls'
import { computeBuildingMeasurements } from '../measurements/measurements'
import { fixtureBuildingScene, type FixtureSpec } from '../scene/fixturePlan'
import { building01, house01, house02 } from '../scene/migrate/fixtureDocuments'
import { fabricsToScene } from '../scene/migrate/fromFabrics'
import type { PlanScene } from '../scene/sceneTypes'
import { settleScene } from '../scene/settle'
import { sceneToFabricsView } from '../scene/view/toFabricsView'
import { generatePlan } from './planGenerator'

const NOW = new Date('2026-11-28T00:00:00Z')
const ends = (bytes: Uint8Array) => ({ sizeBytes: bytes.length, head: bytes.slice(0, 4096), tail: bytes.slice(-4096) })
const sceneOf = (doc: FabricsDocument) => settleScene(fabricsToScene(doc).scene)

const PLANS: [string, () => PlanScene][] = [
  ['maison simple HOUSE-01', () => sceneOf(house01())],
  ['maison à étage HOUSE-02', () => sceneOf(house02())],
  ['villa ROOMIT (RDC + R+1)', () => fixtureBuildingScene([rdc, r1] as unknown as FixtureSpec[])],
  ['petit immeuble IMM-01 (R+3)', () => sceneOf(building01())],
  ['plan généré de 1 000 éléments', () => sceneOf(generatePlan({ seed: 11, elements: 1000 }))],
]

describe.each(PLANS)('épreuve : %s', (name, create) => {
  const scene = create()
  const document = sceneToFabricsView(scene)
  const building = computeBuildingMeasurements(document)

  it('métrés non vides et aucun point « à corriger » dans l’onglet Contrôles', () => {
    expect(building.total.totals.roomArea).toBeGreaterThan(0)
    expect(countByGroup(planControls({ document, building })).fix).toBe(0)
  })

  it('sauvegarde puis restauration : mêmes métrés', async () => {
    const project: Project = { id: 'p', name, kind: 'plan', document, scene, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }
    const read = await readBackup(await buildBackup({ project, estimate: null, assets: {} }, NOW))
    if (!read.ok) throw new Error(read.reason)
    expect(computeBuildingMeasurements(read.project.document).total.totals).toEqual(building.total.totals)
  })

  it('l’IFC exporté passe le contrôle d’import (format, fin du fichier)', () => {
    const { ifc } = buildFabricsIfc(scene, { projectName: name, labels: { levelSlab: 'Dalle' }, timestamp: NOW })
    expect(guardIfcFile(ends(new TextEncoder().encode(ifc))).ok).toBe(true)
  }, 30_000)
})

describe('épreuve : IFC extérieurs (exemples de Pascal, tests locaux)', () => {
  const dir = 'packages/pascal/packages/ifc-converter/tests/fixtures'
  const files = readdirSync(dir).filter((name) => name.toLowerCase().endsWith('.ifc'))
  it.each(files)('%s passe le contrôle avant lecture', (file) => {
    expect(guardIfcFile(ends(new Uint8Array(readFileSync(`${dir}/${file}`)))).ok).toBe(true)
  })
})
