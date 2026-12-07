import { expect, test } from 'vitest'
import { formatLinearMeasurement } from '@fabrics/core'
import { formatConstructionLength } from './construction-length'

// Fabrics : toujours des cm, même pour une cote enregistrée en `meters` (ancien réglage par défaut).
test('une cote enregistrée en mètres se lit en cm', () => {
  expect(formatConstructionLength(8.02, 'metric', 'editor', { metricNotation: 'meters' })).toBe('802')
  expect(formatConstructionLength(2.805, 'metric', 'document', { metricNotation: 'millimeters' })).toBe('280,5')
  expect(formatLinearMeasurement(2.605, 'metric', 'meters')).toBe('260,5 cm')
})
