import type { EditorI18n } from '@fabrics/core'
import { describe, expect, test } from 'vitest'
import { cabinetPlacementLabel, cabinetPlacementTargetText } from './placement-labels'

// Rend l'identifiant et ses valeurs au lieu du texte traduit.
const i18n = {
  _: (descriptor: { id: string; values?: Record<string, unknown> }) =>
    descriptor.values ? `${descriptor.id} ${JSON.stringify(descriptor.values)}` : descriptor.id,
} as unknown as EditorI18n

const base = { valid: true, snappedToWall: false }
const join = { side: 'left' as const, name: 'Cuisine' }

describe('textes de pose des meubles de cuisine', () => {
  test("l'étiquette suit l'état de la pose", () => {
    expect(cabinetPlacementLabel(i18n, { ...base, insertionFailure: {} }, null, 'X')).toBe(
      'node.cabinet.tool.noSpaceToInsert',
    )
    expect(cabinetPlacementLabel(i18n, { ...base, valid: false, neighborJoin: join }, null, 'X')).toBe(
      'node.cabinet.tool.blockedBesideNeighbor {"name":"Cuisine","side":"left"}',
    )
    expect(cabinetPlacementLabel(i18n, { ...base, valid: false }, null, 'X')).toBeNull()
    expect(cabinetPlacementLabel(i18n, base, { legs: 2, modules: 3 }, 'X')).toBe(
      'node.cabinet.tool.runProgress {"legs":2,"modules":3}',
    )
    expect(
      cabinetPlacementLabel(i18n, { ...base, snappedToWall: true, snapReason: 'corner' }, null, 'X'),
    ).toBe('node.cabinet.tool.cornerSnap')
    expect(cabinetPlacementLabel(i18n, { ...base, snappedToWall: true }, null, 'X')).toBe(
      'node.cabinet.tool.wallSnap',
    )
    expect(cabinetPlacementLabel(i18n, base, null, 'Évier')).toBe(
      'node.cabinet.tool.placeNamed {"name":"Évier"}',
    )
    expect(cabinetPlacementLabel(i18n, base, null, undefined)).toBe('node.cabinet.tool.placeCabinet')
  })

  test("la ligne d'état de la bibliothèque Cuisine", () => {
    expect(cabinetPlacementTargetText(i18n, { valid: false })).toBe(
      'node.cabinet.tool.placementBlockedOverlap',
    )
    expect(cabinetPlacementTargetText(i18n, { valid: false, insertionFailure: {} })).toBe(
      'node.cabinet.tool.noSpaceInKitchenRun',
    )
    expect(cabinetPlacementTargetText(i18n, { valid: true, neighborJoin: join })).toBe(
      'node.cabinet.tool.joinNeighbor {"name":"Cuisine","side":"left"}',
    )
    expect(cabinetPlacementTargetText(i18n, { valid: true })).toBeNull()
  })
})
