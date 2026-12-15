import { describe, expect, test } from 'vitest'
import {
  OPENING_WALL_SNAP_MIN_METERS,
  OPENING_WALL_SNAP_PIXELS,
  openingMissedWallMessage,
  openingPlacementCursor,
  openingWallSnapDistance,
} from './opening-wall-target'

describe('pose d’une porte ou d’une fenêtre sur le plan', () => {
  test('la tolérance vaut au moins 50 cm', () => {
    expect(openingWallSnapDistance(0.005)).toBe(OPENING_WALL_SNAP_MIN_METERS)
    expect(openingWallSnapDistance(0)).toBe(OPENING_WALL_SNAP_MIN_METERS)
    expect(openingWallSnapDistance(Number.NaN)).toBe(OPENING_WALL_SNAP_MIN_METERS)
    expect(openingWallSnapDistance(-1)).toBe(OPENING_WALL_SNAP_MIN_METERS)
  })

  test('plan très dézoomé : la tolérance suit les pixels à l’écran', () => {
    // 10 cm par pixel : 16 pixels font 1,6 m.
    expect(openingWallSnapDistance(0.1)).toBeCloseTo(0.1 * OPENING_WALL_SNAP_PIXELS)
  })

  test('un message distinct pour la porte et pour la fenêtre', () => {
    const door = openingMissedWallMessage('door')
    const window = openingMissedWallMessage('window')
    expect(door).toBeTruthy()
    expect(window).toBeTruthy()
    expect(door).not.toBe(window)
  })

  test('curseur « interdit » hors d’un mur visé', () => {
    expect(openingPlacementCursor(false, 'default')).toBe('not-allowed')
    expect(openingPlacementCursor(true, 'default')).toBe('default')
  })
})
