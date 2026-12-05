import { describe, expect, it } from 'vitest'
import { formatElevation } from './labels'

describe('formatElevation', () => {
  it('écrit les altitudes en cm avec leur signe', () => {
    expect(formatElevation(0)).toBe('± 0 cm')
    expect(formatElevation(2500)).toBe('+ 250 cm')
    expect(formatElevation(-305)).toBe('− 30,5 cm')
  })
})
