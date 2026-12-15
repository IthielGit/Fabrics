import { describe, expect, it } from 'vitest'
import {
  OPENING_SNAP_STEP_M,
  openingAlignmentPullActive,
  resolveOpeningSnap,
  snapOpeningEdgeToStep,
} from './opening-snap'

describe('snapOpeningEdgeToStep', () => {
  it('uses a fixed 5 cm step', () => {
    expect(OPENING_SNAP_STEP_M).toBe(0.05)
  })

  it('puts the edges of a 90 cm door on the 5 cm step', () => {
    // Raw centre 1.237 m → edge at 0.787 m → 0.80 m → centre 1.25 m.
    expect(snapOpeningEdgeToStep(1.237, 0.9)).toBeCloseTo(1.25, 9)
  })

  it('measures the step from the edge, not the centre, for an odd width', () => {
    // 85 cm wide: edge = centre − 0.425. Raw centre 1.0 → edge 0.575 → 0.55 or 0.60.
    const centre = snapOpeningEdgeToStep(1.0, 0.85)
    const edge = centre - 0.425
    expect(Math.abs(edge / 0.05 - Math.round(edge / 0.05))).toBeLessThan(1e-9)
    expect(Math.abs(centre - 1.0)).toBeLessThanOrEqual(0.025 + 1e-9)
  })

  it('returns clean values without float residue', () => {
    expect(snapOpeningEdgeToStep(0.8, 0.9)).toBe(0.8)
    expect(snapOpeningEdgeToStep(0.351, 0.1)).toBe(0.35)
  })

  it('passes the raw value through with a non-positive step', () => {
    expect(snapOpeningEdgeToStep(1.237, 0.9, 0)).toBe(1.237)
  })
})

describe('resolveOpeningSnap', () => {
  it('grid: the 5 cm step when nothing aligns', () => {
    expect(resolveOpeningSnap({ raw: 1.237, size: 0.9, aligned: null, mode: 'grid' })).toBeCloseTo(
      1.25,
      9,
    )
  })

  it('grid: a wall end or neighbour within the pull wins over the step', () => {
    expect(resolveOpeningSnap({ raw: 0.47, size: 0.9, aligned: 0.45, mode: 'grid' })).toBe(0.45)
    // An off-step neighbour edge still wins (alignment first, then the step).
    expect(resolveOpeningSnap({ raw: 1.24, size: 0.9, aligned: 1.2137, mode: 'grid' })).toBe(
      1.2137,
    )
  })

  it('lines: alignment pull, otherwise the raw cursor', () => {
    expect(resolveOpeningSnap({ raw: 1.237, size: 0.9, aligned: null, mode: 'lines' })).toBe(1.237)
    expect(resolveOpeningSnap({ raw: 1.237, size: 0.9, aligned: 1.2, mode: 'lines' })).toBe(1.2)
  })

  it('lines with magnetic snap disabled: raw cursor only', () => {
    expect(
      resolveOpeningSnap({
        raw: 1.237,
        size: 0.9,
        aligned: 1.2,
        mode: 'lines',
        magneticEnabled: false,
      }),
    ).toBe(1.237)
  })

  it('off: the raw cursor, alignment ignored', () => {
    expect(resolveOpeningSnap({ raw: 1.237, size: 0.9, aligned: 1.2, mode: 'off' })).toBe(1.237)
  })
})

describe('openingAlignmentPullActive', () => {
  it('pulls in grid and lines modes, not when off', () => {
    expect(openingAlignmentPullActive('grid')).toBe(true)
    expect(openingAlignmentPullActive('lines')).toBe(true)
    expect(openingAlignmentPullActive('lines', false)).toBe(false)
    expect(openingAlignmentPullActive('off')).toBe(false)
  })
})
