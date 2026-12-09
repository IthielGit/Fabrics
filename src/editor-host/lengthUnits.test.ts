import { formatAreaLabel, formatLinearMeasurement } from '@fabrics/core'
import { useViewer } from '@fabrics/viewer'
import { describe, expect, it } from 'vitest'
import { centimetrePatch, pinCentimetres } from './lengthUnits'

describe('centimetrePatch', () => {
  it('ne change rien quand Fabrics est déjà en cm', () => {
    expect(centimetrePatch({ unit: 'metric', metricNotation: 'centimeters', unitExplicit: true })).toBeNull()
  })

  it('ramène en cm un réglage en mètres, en mm ou en pieds', () => {
    const cm = { unit: 'metric', metricNotation: 'centimeters', unitExplicit: true }
    expect(centimetrePatch({ unit: 'metric', metricNotation: 'meters', unitExplicit: true })).toEqual(cm)
    expect(centimetrePatch({ unit: 'metric', metricNotation: 'millimeters', unitExplicit: true })).toEqual(cm)
    expect(centimetrePatch({ unit: 'imperial', metricNotation: 'centimeters', unitExplicit: true })).toEqual(cm)
    expect(centimetrePatch({ unit: 'metric', metricNotation: 'centimeters', unitExplicit: false })).toEqual(cm)
  })
})

describe('pinCentimetres', () => {
  it('affiche les longueurs en cm (une décimale au besoin) et les surfaces en m² à 2 décimales', () => {
    pinCentimetres()
    expect(formatLinearMeasurement(2.8, 'metric')).toBe('280 cm')
    expect(formatLinearMeasurement(2.805, 'metric')).toBe('280,5 cm')
    expect(formatLinearMeasurement(40, 'metric')).toBe('4000 cm')
    expect(formatAreaLabel(31.85, 'metric')).toBe('31,85 m²')
  })

  it('remet la vue en cm si quelqu’un choisit les mètres ou les mm', () => {
    pinCentimetres()
    useViewer.getState().setMetricNotation('meters')
    expect(useViewer.getState().metricNotation).toBe('centimeters')
    useViewer.getState().setMetricNotation('millimeters')
    expect(useViewer.getState().metricNotation).toBe('centimeters')
    useViewer.getState().setUnit('imperial')
    expect(useViewer.getState().unit).toBe('metric')
  })
})
