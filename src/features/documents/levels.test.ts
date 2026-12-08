import { describe, expect, it } from 'vitest'
import type { CanvasElement, Level, RoomElement, WallElement } from '../../types/document'
import { elementsOfLevel, elementsOnLevel, levelAbove, levelBelow, validActiveLevelId } from './levels'

const level = (id: string, elevation: number, height = 2700): Level => ({
  id,
  name: id,
  elevation,
  height,
  slabThickness: 200,
})

const BASE = { rotation: 0, opacity: 1, locked: false, hidden: false, x: 0, y: 0 }

const wall = (id: string, levelId?: string): WallElement => ({
  ...BASE,
  id,
  name: id,
  type: 'wall',
  points: [0, 0, 4000, 0],
  thickness: 200,
  height: 2700,
  fill: '#444',
  levelId,
})

const room = (id: string, levelId?: string): RoomElement => ({
  ...BASE,
  id,
  name: id,
  type: 'room',
  points: [0, 0, 4000, 0, 4000, 3000, 0, 3000],
  fill: '#0f0',
  showLabel: true,
  levelId,
})

const THREE = [level('A', 0), level('B', 2700), level('C', 5400)]

describe('niveaux : liste', () => {
  it('trouve le niveau du dessous', () => {
    expect(levelBelow(THREE, 'B')?.id).toBe('A')
    expect(levelBelow(THREE, 'A')).toBeUndefined()
  })

  it('le niveau actif retombe sur le plus bas s’il n’existe plus', () => {
    expect(validActiveLevelId(THREE, 'B')).toBe('B')
    expect(validActiveLevelId(THREE, 'disparu')).toBe('A')
    expect(validActiveLevelId(THREE, null)).toBe('A')
    expect(validActiveLevelId(undefined, 'A')).toBeNull()
  })
})

describe('niveaux : éléments', () => {
  const elements: CanvasElement[] = [wall('w0', 'A'), wall('w1', 'B'), room('common')]

  it('elementsOnLevel garde les éléments du niveau et ceux communs à tous', () => {
    expect(elementsOnLevel(elements, 'A').map((e) => e.id)).toEqual(['w0', 'common'])
  })

  it('elementsOfLevel ne garde que ceux du niveau', () => {
    expect(elementsOfLevel(elements, 'B').map((e) => e.id)).toEqual(['w1'])
  })
})

describe('niveau du dessus', () => {
  it('aucun au-dessus du dernier niveau', () => {
    expect(levelAbove(THREE, 'B')?.id).toBe('C')
    expect(levelAbove(THREE, 'C')).toBeUndefined()
  })
})
