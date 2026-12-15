import { AREA_LABEL_DECIMALS, formatAreaLabel, type LinearUnit, useRoomAreaShown } from '@fabrics/core'

/** Surface d'une pièce sur une étiquette : `12,4 m²` (au dixième, M24 ter B1), par la mise en forme unique. */
export function formatRoomArea(squareMeters: number, unit: LinearUnit, _locale?: string): string {
  return formatAreaLabel(squareMeters, unit, AREA_LABEL_DECIMALS)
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
