import { afterEach, expect, test } from 'bun:test'
import { configureMeasurementDisplay, formatLinearMeasurement } from '@pascal-app/core'
import { formatConstructionLength } from './construction-length'

afterEach(() => configureMeasurementDisplay({ metricNotation: 'meters', locked: false }))

// Fabrics pins centimetres: a dimension saved with `meters` (the old default) still reads in cm.
test('a host-locked notation wins over the notation a dimension stores', () => {
  configureMeasurementDisplay({ metricNotation: 'centimeters', locked: true })
  expect(formatConstructionLength(8.02, 'metric', 'editor', { metricNotation: 'meters' })).toBe('802')
  expect(formatLinearMeasurement(2.605, 'metric', 'meters')).toMatch(/^260[.,]5cm$/)
})

test('without a lock, the stored notation is kept', () => {
  expect(formatConstructionLength(8.02, 'metric', 'editor', { metricNotation: 'meters' })).toBe('8.02m')
})
