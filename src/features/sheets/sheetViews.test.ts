/**
 * Écran Vues : chaque plan est coté dès son ouverture (Client par défaut), plan de plafond compris.
 * Cas réel : ROOMIT RDC.
 */
import { describe, expect, it } from 'vitest'
import rdc from '../../../fixtures/ROOMIT-RDC/spec.json'
import { buildBuildingModel } from '../building/model'
import { fixtureBuildingScene, type FixtureSpec } from '../scene/fixturePlan'
import { sceneToFabricsView } from '../scene/view/toFabricsView'
import { DEFAULT_SHEET_DIMENSIONING, sheetView, type SheetContext } from './sheetViews'

const view = sceneToFabricsView(fixtureBuildingScene([rdc] as unknown as FixtureSpec[]))
const levelId = view.levels![0].id

function context(sheetDimensioning: SheetContext['sheetDimensioning']): SheetContext {
  return {
    model: buildBuildingModel({ elements: view.elements, levels: view.levels, plan: view.plan }),
    document: view,
    sections: [],
    levelSymbols: () => null,
    roofPlans: () => null,
    sheetDimensioning,
    roofAreas: false,
  }
}

const dimensionCount = (kind: 'level' | 'ceiling', modes: SheetContext['sheetDimensioning']) =>
  sheetView({ kind, levelId }, context(modes))
    .build()!
    .texts.filter((t) => t.category === 'dimensions').length

describe('cotes des plans de l’écran Vues', () => {
  it('Client par défaut', () => {
    expect(DEFAULT_SHEET_DIMENSIONING).toBe('client')
  })

  it('plan de niveau et plan de plafond cotés sans réglage', () => {
    expect(dimensionCount('level', {})).toBeGreaterThan(0)
    expect(dimensionCount('ceiling', {})).toBeGreaterThan(0)
  })

  it('plan de plafond : « Aucune » retire les cotes, Exécution en ajoute', () => {
    expect(dimensionCount('ceiling', { [levelId]: 'none' })).toBe(0)
    expect(dimensionCount('ceiling', { [levelId]: 'execution' })).toBeGreaterThan(dimensionCount('ceiling', {}))
  })

  it('plan de plafond : les hauteurs sous plafond restent, sans doubler les étiquettes de pièce', () => {
    const texts = sheetView({ kind: 'ceiling', levelId }, context({ [levelId]: 'execution' })).build()!.texts
    const hsp = texts.filter((t) => t.text.startsWith('HSP'))
    expect(hsp.length).toBeGreaterThan(0)
    const names = view.elements.flatMap((el) => (el.type === 'room' && el.levelId === levelId && el.name ? [el.name] : []))
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(texts.filter((t) => t.text === name).length, name).toBeLessThanOrEqual(1)
  })
})
