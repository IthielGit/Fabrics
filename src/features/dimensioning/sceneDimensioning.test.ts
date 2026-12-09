import { describe, expect, it } from 'vitest'
import type { DimensioningMode } from './types'
import { dimensioningFromScene, sceneDimensionsFor, sameSceneDimensions, type SceneDimensionState } from './sceneDimensioning'

const cleanPlan: SceneDimensionState = {
  mode: 'default',
  showDimensions: true,
  dimensionDetail: 'complete',
  visibility: { automaticDimensions: true, openingMarks: true, structuralGrids: true },
}

describe('cotation de Fabrics sur le plan de Fabrics', () => {
  it('Client et Technique passent le plan en mode Expert, sans les cotes ni les repères de l’éditeur (U6, A3)', () => {
    expect(sceneDimensionsFor('client', cleanPlan)).toEqual({
      mode: 'expert',
      showDimensions: true,
      dimensionDetail: 'overall',
      visibility: { automaticDimensions: false, openingMarks: false, structuralGrids: false },
    })
    expect(sceneDimensionsFor('execution', cleanPlan).dimensionDetail).toBe('complete')
    expect(sceneDimensionsFor('execution', cleanPlan).visibility).toEqual({ automaticDimensions: false, openingMarks: false, structuralGrids: true })
  })

  it('un seul moteur de cotes : l’éditeur ne dessine jamais ses cotes automatiques ni ses repères', () => {
    for (const mode of ['none', 'client', 'execution'] as DimensioningMode[]) {
      const { visibility } = sceneDimensionsFor(mode, cleanPlan)
      expect(visibility.automaticDimensions || visibility.openingMarks).toBe(false)
    }
  })

  it('Aucune coupe les cotes sans changer le mode du plan', () => {
    const expert = sceneDimensionsFor('execution', cleanPlan)
    expect(sceneDimensionsFor('none', expert)).toEqual({ ...expert, showDimensions: false })
    expect(sceneDimensionsFor('none', expert).mode).toBe('expert')
  })

  it('aller-retour : chaque cotation se relit telle quelle depuis le plan', () => {
    for (const mode of ['none', 'client', 'execution'] as DimensioningMode[]) {
      expect(dimensioningFromScene(sceneDimensionsFor(mode, cleanPlan), mode)).toBe(mode)
    }
  })

  it('le plan « Par défaut » de Fabrics ne montre aucune cote : Aucune', () => {
    expect(dimensioningFromScene(cleanPlan)).toBe('none')
    expect(sameSceneDimensions(cleanPlan, { ...cleanPlan })).toBe(true)
    expect(sameSceneDimensions(cleanPlan, { ...cleanPlan, mode: 'expert' })).toBe(false)
  })
})
