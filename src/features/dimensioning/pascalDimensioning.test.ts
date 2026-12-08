import { describe, expect, it } from 'vitest'
import type { DimensioningMode } from './types'
import { dimensioningFromPascal, pascalDimensionsFor, samePascalDimensions, type PascalDimensionState } from './pascalDimensioning'

const cleanPlan: PascalDimensionState = {
  mode: 'default',
  showDimensions: true,
  dimensionDetail: 'complete',
  visibility: { automaticDimensions: true, openingMarks: true, structuralGrids: true },
}

describe('cotation de Fabrics sur le plan de Pascal', () => {
  it('Client et Technique passent le plan en mode Expert, sans les cotes ni les repères de l’éditeur (U6, A3)', () => {
    expect(pascalDimensionsFor('client', cleanPlan)).toEqual({
      mode: 'expert',
      showDimensions: true,
      dimensionDetail: 'overall',
      visibility: { automaticDimensions: false, openingMarks: false, structuralGrids: false },
    })
    expect(pascalDimensionsFor('execution', cleanPlan).dimensionDetail).toBe('complete')
    expect(pascalDimensionsFor('execution', cleanPlan).visibility).toEqual({ automaticDimensions: false, openingMarks: false, structuralGrids: true })
  })

  it('un seul moteur de cotes : l’éditeur ne dessine jamais ses cotes automatiques ni ses repères', () => {
    for (const mode of ['none', 'client', 'execution'] as DimensioningMode[]) {
      const { visibility } = pascalDimensionsFor(mode, cleanPlan)
      expect(visibility.automaticDimensions || visibility.openingMarks).toBe(false)
    }
  })

  it('Aucune coupe les cotes sans changer le mode du plan', () => {
    const expert = pascalDimensionsFor('execution', cleanPlan)
    expect(pascalDimensionsFor('none', expert)).toEqual({ ...expert, showDimensions: false })
    expect(pascalDimensionsFor('none', expert).mode).toBe('expert')
  })

  it('aller-retour : chaque cotation se relit telle quelle depuis le plan', () => {
    for (const mode of ['none', 'client', 'execution'] as DimensioningMode[]) {
      expect(dimensioningFromPascal(pascalDimensionsFor(mode, cleanPlan), mode)).toBe(mode)
    }
  })

  it('le plan « Par défaut » de Pascal ne montre aucune cote : Aucune', () => {
    expect(dimensioningFromPascal(cleanPlan)).toBe('none')
    expect(samePascalDimensions(cleanPlan, { ...cleanPlan })).toBe(true)
    expect(samePascalDimensions(cleanPlan, { ...cleanPlan, mode: 'expert' })).toBe(false)
  })
})
