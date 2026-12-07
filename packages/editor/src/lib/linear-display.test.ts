import { describe, expect, test } from 'vitest'
import { getLinearDisplay } from './linear-display'

describe('champs de longueur en cm', () => {
  test('stockés en mètres, affichés et saisis en centimètres', () => {
    const display = getLinearDisplay('m', 2, 0.05)
    expect(display.displayUnit).toBe('cm')
    expect(display.parseUnit).toBe('cm')
    expect(display.toDisplay(2.5)).toBe(250)
    expect(display.toStored(180)).toBe(1.8)
    expect(display.toStored(-25)).toBe(-0.25)
    expect(display.precision).toBe(1)
    expect(display.minPrecision).toBe(0)
    expect(display.step).toBe(5)
  })

  test('garde la précision sous le millimètre quand le champ la permet', () => {
    const display = getLinearDisplay('m', 4, 0.0001)
    expect(display.precision).toBe(2)
    expect(display.toDisplay(0.0125)).toBe(1.25)
    expect(display.roundStored(0.012541)).toBeCloseTo(0.0125, 12)
  })

  test('aller-retour exact', () => {
    for (const stored of [0, 0.01, 0.125, 0.9, 2.1, -0.25]) {
      const display = getLinearDisplay('m', 2, 0.01)
      expect(display.toStored(display.toDisplay(stored))).toBeCloseTo(stored, 12)
    }
  })

  test('les autres champs gardent leur unité et leur pas', () => {
    for (const unit of ['°', 'rad', '%', '', 'in', 'cm']) {
      const display = getLinearDisplay(unit, 2, 0.05)
      expect(display.displayUnit).toBe(unit)
      expect(display.parseUnit).toBeUndefined()
      expect(display.toDisplay(12.5)).toBe(12.5)
      expect(display.precision).toBe(2)
      expect(display.step).toBe(0.05)
    }
  })
})
