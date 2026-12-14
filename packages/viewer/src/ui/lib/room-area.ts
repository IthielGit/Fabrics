import { formatAreaLabel, type LinearUnit, useRoomAreaShown } from '@fabrics/core'

/** Surface d'une pièce : `12,40 m²`, par la mise en forme unique (M24 bis, U4). */
export function formatRoomArea(squareMeters: number, unit: LinearUnit, _locale?: string): string {
  return formatAreaLabel(squareMeters, unit)
}

/**
 * Texte de la surface d'une pièce sur son étiquette (M24 ter A1) : la surface fournie par l'application
 * dans la convention du projet, suivie de cette convention (`31,85 m² · int.`). Sans application (éditeur
 * seul) : la surface du contour (`fallbackM2`), sans convention.
 */
export function useRoomAreaText(zoneId: string, fallbackM2: number, unit: LinearUnit, locale?: string): string {
  const shown = useRoomAreaShown(zoneId, fallbackM2)
  const text = formatRoomArea(shown.area, unit, locale)
  return shown.convention ? `${text} · ${shown.convention}` : text
}
