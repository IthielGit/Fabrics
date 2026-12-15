import type { EditorI18n } from '@fabrics/core'

// Textes affichés pendant la pose d'un meuble de cuisine (étiquette au-dessus du fantôme et ligne
// d'état de la bibliothèque Cuisine), traduits à l'affichage (M24 quater, lot B).

type NeighborJoin = { side: 'left' | 'right'; name: string }

/** « Joindre à … » ou « Bloqué à côté de … », avec le côté et la profondeur alignée. */
export function cabinetNeighborJoinText(
  i18n: EditorI18n,
  join: NeighborJoin,
  valid: boolean,
): string {
  const values = { name: join.name, side: join.side }
  return valid
    ? i18n._({
        id: 'node.cabinet.tool.joinNeighbor',
        message: 'Join {name} · {side, select, left {left side} other {right side}} · Depth matched',
        values,
      })
    : i18n._({
        id: 'node.cabinet.tool.blockedBesideNeighbor',
        message:
          'Blocked beside {name} · {side, select, left {left side} other {right side}} · Depth matched',
        values,
      })
}

/** La ligne d'état de la bibliothèque Cuisine pendant la pose, ou rien. */
export function cabinetPlacementTargetText(
  i18n: EditorI18n,
  placement: { valid: boolean; insertionFailure?: unknown; neighborJoin?: NeighborJoin },
): string | null {
  const noSpace = () =>
    i18n._({ id: 'node.cabinet.tool.noSpaceInKitchenRun', message: 'No space in this kitchen run' })
  if (!placement.valid)
    return placement.insertionFailure
      ? noSpace()
      : i18n._({
          id: 'node.cabinet.tool.placementBlockedOverlap',
          message: 'Placement blocked: overlaps an item or wall opening',
        })
  if (placement.neighborJoin) return cabinetNeighborJoinText(i18n, placement.neighborJoin, true)
  return placement.insertionFailure ? noSpace() : null
}

/** L'étiquette au-dessus du meuble posé, ou rien. */
export function cabinetPlacementLabel(
  i18n: EditorI18n,
  placement: {
    valid: boolean
    snappedToWall: boolean
    snapReason?: string
    insertionFailure?: unknown
    neighborJoin?: NeighborJoin
  },
  stretch: { legs: number; modules: number } | null,
  previewName: string | undefined,
): string | null {
  if (placement.insertionFailure)
    return i18n._({
      id: 'node.cabinet.tool.noSpaceToInsert',
      message: 'No space in this run to insert this cabinet',
    })
  if (placement.neighborJoin)
    return cabinetNeighborJoinText(i18n, placement.neighborJoin, placement.valid)
  if (!placement.valid) return null
  if (stretch)
    return i18n._({
      id: 'node.cabinet.tool.runProgress',
      message:
        '{legs, plural, one {# leg} other {# legs}} · {modules, plural, one {# module} other {# modules}} · Click to continue · Double-click/Esc to finish',
      values: stretch,
    })
  if (placement.snappedToWall)
    return placement.snapReason === 'cabinet-edge'
      ? i18n._({ id: 'node.cabinet.tool.edgeSnap', message: 'Edge snap' })
      : placement.snapReason === 'corner'
        ? i18n._({ id: 'node.cabinet.tool.cornerSnap', message: 'Corner snap' })
        : i18n._({ id: 'node.cabinet.tool.wallSnap', message: 'Wall snap' })
  return previewName
    ? i18n._({ id: 'node.cabinet.tool.placeNamed', message: 'Place {name}', values: { name: previewName } })
    : i18n._({ id: 'node.cabinet.tool.placeCabinet', message: 'Place cabinet' })
}
