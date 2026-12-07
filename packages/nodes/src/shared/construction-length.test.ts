import { describe, expect, test } from 'vitest'
import { formatConstructionLength } from './construction-length'

describe('formatConstructionLength profiles', () => {
  test('reads metric dimensions in centimetres without a suffix (M24 bis, U4)', () => {
    expect(formatConstructionLength(3.456, 'metric')).toBe('345,6')
    expect(formatConstructionLength(-0.0004, 'metric')).toBe('0')
  })

  test('metric documents read in centimetres too', () => {
    expect(formatConstructionLength(3.4564, 'metric', 'document')).toBe('345,6')
    expect(formatConstructionLength(-0.004, 'metric', 'document')).toBe('-0,4')
  })

  test('keeps architectural imperial notation in document output', () => {
    expect(formatConstructionLength(1.524, 'imperial', 'document')).toBe(`5'-0"`)
  })

  test('ignores a stored metric notation and honors imperial precision', () => {
    expect(
      formatConstructionLength(1.524, 'metric', 'editor', { metricNotation: 'millimeters' }),
    ).toBe('152,4')
    expect(
      formatConstructionLength((7 * 12 + 5.25) * 0.0254, 'imperial', 'editor', {
        imperialPrecision: '1/2',
      }),
    ).toBe(`7'-5 1/2"`)
  })
})
