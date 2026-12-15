import { expect, test } from 'vitest'
import { GuideScaleReference } from '@fabrics/core'
import { z } from 'zod'
import { createGuideScaleReference, formatReferenceScaleLabel } from '../../lib/reference-scale'
import {
  getVisibleGridSteps,
  fitFloorplanBounds,
  isTrackpadPanWheel,
  formatFloorplanNumber,
  getReferenceScaleInputError,
  parseReferenceScaleLength,
} from './floorplan-panel'

const Core106GuideScaleReference = z.object({
  start: z.tuple([z.number(), z.number()]),
  end: z.tuple([z.number(), z.number()]),
  realLengthMeters: z.number().positive(),
  measuredLengthUnits: z.number().positive(),
  metersPerUnit: z.number().positive(),
  label: z.string(),
})

function runtimeScaleReference(overrides: Record<string, unknown> = {}): GuideScaleReference {
  return {
    start: [0, 0],
    end: [1, 0],
    realLengthMeters: 2.75,
    measuredLengthUnits: 1,
    metersPerUnit: 2.75,
    label: '2.75 m',
    ...overrides,
  } as unknown as GuideScaleReference
}

test('floor-plan reference scales parse with the scoped locale', () => {
  expect(parseReferenceScaleLength('1,000', 'meters', 'fr')).toBe(1)
  expect(parseReferenceScaleLength('1,000', 'meters', 'en')).toBe(1000)
})

test('floor-plan reference scales display with the scoped locale', () => {
  expect(formatFloorplanNumber(2.75, 'fr')).toBe('2,75')
  expect(formatFloorplanNumber(2.75, 'en')).toBe('2.75')
})

test('reference-scale scenes remain compatible and format numeric and legacy labels', () => {
  const reference = createGuideScaleReference(
    {
      start: [0, 0],
      end: [1, 0],
      realLengthMeters: 2.75,
      measuredLengthUnits: 1,
      metersPerUnit: 2.75,
    },
    2.75,
    'meters',
  )

  expect(reference).toEqual({
    start: [0, 0],
    end: [1, 0],
    realLengthMeters: 2.75,
    measuredLengthUnits: 1,
    metersPerUnit: 2.75,
    displayLength: 2.75,
    displayUnit: 'meters',
    label: '2.75 m',
  })
  expect(Core106GuideScaleReference.safeParse(reference).success).toBe(true)
  expect(formatReferenceScaleLabel(reference, 'fr')).toBe('2,75 m')
  expect(formatReferenceScaleLabel(reference, 'en')).toBe('2.75 m')
  const legacyFrenchReference = GuideScaleReference.parse({
    start: [0, 0],
    end: [1, 0],
    realLengthMeters: 2.75,
    measuredLengthUnits: 1,
    metersPerUnit: 2.75,
    label: '2,75 m',
  })
  expect(formatReferenceScaleLabel(legacyFrenchReference, 'en')).toBe('2.75 m')
  expect(
    formatReferenceScaleLabel(
      GuideScaleReference.parse({
        ...legacyFrenchReference,
        label: '2.75 m',
      }),
      'fr',
    ),
  ).toBe('2,75 m')
  expect(
    formatReferenceScaleLabel(
      GuideScaleReference.parse({
        ...legacyFrenchReference,
        label: 'Known span',
      }),
      'fr',
    ),
  ).toBe('Known span')
})

test('oversized legacy reference labels bypass parsing within the input budget', () => {
  const label = `${'1, '.repeat(34_000)}?`
  const reference = runtimeScaleReference({ label })
  const startedAt = performance.now()
  const formatted = formatReferenceScaleLabel(reference, 'en')
  const elapsed = performance.now() - startedAt

  expect(formatted).toBe(label)
  expect(elapsed).toBeLessThan(50)
})

test('reference-scale labels tolerate malformed persisted values', () => {
  expect(formatReferenceScaleLabel(runtimeScaleReference({ label: 42 }), 'en')).toBe('42')
  expect(formatReferenceScaleLabel(runtimeScaleReference({ label: null }), 'en')).toBe('')
  expect(
    formatReferenceScaleLabel(runtimeScaleReference({ label: { toString: null } }), 'en'),
  ).toBe('')
  expect(
    formatReferenceScaleLabel(runtimeScaleReference({ label: Object.create(null) }), 'en'),
  ).toBe('')
  expect(formatReferenceScaleLabel(runtimeScaleReference({ label: Symbol('x') }), 'en')).toBe('')
  expect(formatReferenceScaleLabel(runtimeScaleReference({ label: ['1 m'] }), 'en')).toBe('')
  expect(
    formatReferenceScaleLabel(
      runtimeScaleReference({
        displayLength: 2.75,
        displayUnit: '__proto__',
        label: 'fallback',
      }),
      'en',
    ),
  ).toBe('fallback')
  expect(
    formatReferenceScaleLabel(
      runtimeScaleReference({
        displayLength: 2.75,
        displayUnit: 'constructor',
        label: 'fallback',
      }),
      'en',
    ),
  ).toBe('fallback')
  expect(
    formatReferenceScaleLabel(
      runtimeScaleReference({
        displayLength: Number.POSITIVE_INFINITY,
        displayUnit: 'meters',
        label: 'fallback',
      }),
      'en',
    ),
  ).toBe('fallback')
  expect(
    formatReferenceScaleLabel(
      runtimeScaleReference({
        displayLength: Number.NaN,
        displayUnit: 'meters',
        label: 'fallback',
      }),
      'en',
    ),
  ).toBe('fallback')
})

test('reference-scale schema caps persisted display lengths', () => {
  expect(
    GuideScaleReference.safeParse(
      runtimeScaleReference({
        displayLength: 1_000_000,
        displayUnit: 'meters',
      }),
    ).success,
  ).toBe(true)
  expect(
    GuideScaleReference.safeParse(
      runtimeScaleReference({
        displayLength: 1_000_001,
        displayUnit: 'meters',
      }),
    ).success,
  ).toBe(false)
})

test('reference-scale calibration rejects lengths the schema would not accept', () => {
  expect(getReferenceScaleInputError('1000000', 'meters', 'en')).toBeNull()
  expect(getReferenceScaleInputError('2.75', 'feet', 'en')).toBeNull()
  expect(getReferenceScaleInputError('1000001', 'meters', 'en')).toBe(
    'Length must be at most 1000000 m.',
  )
  expect(getReferenceScaleInputError('1e9', 'centimeters', 'en')).toBe(
    'Length must be at most 1000000 cm.',
  )
  expect(getReferenceScaleInputError('0', 'meters', 'en')).toBe('Length must be greater than 0.')
  expect(getReferenceScaleInputError('', 'meters', 'en')).toBe('Enter the real length of the line.')
})

test('reference-scale creation drops display fields outside the schema range', () => {
  const base = {
    start: [0, 0] as [number, number],
    end: [1, 0] as [number, number],
    realLengthMeters: 2_000_000,
    measuredLengthUnits: 1,
    metersPerUnit: 2_000_000,
  }
  const oversized = createGuideScaleReference(base, 2_000_000, 'meters')
  expect(oversized.displayLength).toBeUndefined()
  expect(oversized.displayUnit).toBeUndefined()
  expect(oversized.label).toBe('2000000 m')
  expect(GuideScaleReference.safeParse(oversized).success).toBe(true)

  const atCap = createGuideScaleReference(base, 1_000_000, 'meters')
  expect(atCap.displayLength).toBe(1_000_000)
  expect(GuideScaleReference.safeParse(atCap).success).toBe(true)
})

test('legacy reference-scale labels accept whitespace runs between digit groups', () => {
  const label = (value: string) =>
    formatReferenceScaleLabel(runtimeScaleReference({ label: value }), 'en')
  expect(label('1  234,5 m')).toBe('1234.5 m')
  expect(label('1 \u00a0234 cm')).toBe('1234 cm')
  expect(label('12\u202f345\t\t678 ft')).toBe('12345678 ft')
  expect(label('1 234 m')).toBe('1234 m')
  expect(label('1  234  ')).toBe('1  234  ')
})

// Fabrics, M24 ter A2: a plan opens fitted on its level, dimension band and 8 % margin included.
test('fitFloorplanBounds centres the drawing with its dimension band and an 8 % margin', () => {
  // Square pane, 20 m × 10 m drawing: 2 m of dimensions + 8 % of 20 m (1.6 m) on each side.
  const fit = fitFloorplanBounds({ minX: 0, maxX: 20, minY: 0, maxY: 10 }, 1)
  expect(fit.centerX).toBe(10)
  expect(fit.centerY).toBe(5)
  expect(fit.width).toBeCloseTo(20 + 2 * (2 + 1.6), 9)
  // Pane twice as wide as high: the drawing's padded height (10 + 7.2 m) decides the width.
  const wide = fitFloorplanBounds({ minX: 0, maxX: 20, minY: 0, maxY: 10 }, 2)
  expect(wide.width).toBeCloseTo((10 + 2 * (2 + 1.6)) * 2, 9)
})

// Fabrics, M24 ter A3: a mouse wheel and a pinch zoom, two fingers on a trackpad pan.
test('isTrackpadPanWheel tells a trackpad scroll from a wheel notch and a pinch', () => {
  const wheel = { ctrlKey: false, deltaX: 0, deltaY: 100, deltaMode: 0 }
  expect(isTrackpadPanWheel(wheel)).toBe(false)
  expect(isTrackpadPanWheel({ ...wheel, deltaMode: 1, deltaY: 3 })).toBe(false) // Firefox, by lines
  expect(isTrackpadPanWheel({ ...wheel, ctrlKey: true, deltaY: 4.5 })).toBe(false) // pinch
  expect(isTrackpadPanWheel({ ...wheel, deltaY: 4.5 })).toBe(true)
  expect(isTrackpadPanWheel({ ...wheel, deltaY: 12 })).toBe(true)
  expect(isTrackpadPanWheel({ ...wheel, deltaX: 20, deltaY: 100 })).toBe(true)
})

test('M24 ter B5 : la grille dessinée suit le pas d’accrochage, et grossit en multiples de ce pas', () => {
  // 200 px pour 1 m : chaque pas d'au moins 12 px est dessiné tel quel.
  expect(getVisibleGridSteps(5, 1000, 0.5).minorStep).toBe(0.5)
  expect(getVisibleGridSteps(5, 1000, 0.25).minorStep).toBe(0.25)
  expect(getVisibleGridSteps(5, 1000, 0.1).minorStep).toBe(0.1)
  // 5 cm à 200 px/m = 10 px : trop serré, on passe au multiple suivant qui reste sur l'accrochage.
  expect(getVisibleGridSteps(5, 1000, 0.05).minorStep).toBe(0.1)
  // Dézoom (10 px/m) : multiples de 10 cm, jamais 25 cm.
  const coarse = getVisibleGridSteps(100, 1000, 0.1).minorStep
  expect(coarse).toBe(2)
  expect(Math.abs(coarse / 0.1 - Math.round(coarse / 0.1))).toBeLessThan(1e-6)
})
