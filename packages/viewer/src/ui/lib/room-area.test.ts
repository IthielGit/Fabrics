import { expect, test } from 'vitest'
import { formatRoomArea } from './room-area'

test('a room area reads in the active unit system', () => {
  expect(formatRoomArea(33, 'metric')).toBe('33,00 m²')
  expect(formatRoomArea(10, 'imperial')).toBe('107.64ft²')
})
