import { formatAreaLabel, type LinearUnit } from '@fabrics/core'

/** Surface d'une pièce : `12,40 m²`, par la mise en forme unique (M24 bis, U4). */
export function formatRoomArea(squareMeters: number, unit: LinearUnit, _locale?: string): string {
  return formatAreaLabel(squareMeters, unit)
}
