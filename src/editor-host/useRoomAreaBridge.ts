import { type RoomAreaShown, useRoomAreas } from '@fabrics/core'
import { useEffect } from 'react'
import { computeBuildingMeasurements } from '../features/measurements/measurements'
import { roomAreasByZone } from '../features/measurements/roomArea'
import { t } from '../i18n/t'
import { useEditorStore } from '../stores/editorStore'

/**
 * Surfaces des pièces → éditeur du plan (M24 ter A1). Les étiquettes, le panneau de la pièce et la
 * surface de la zone sélectionnée affichent la surface des Métrés, dans la convention du projet : un
 * seul calcul (`features/measurements/roomArea.ts`), aucune divergence possible.
 */
export function useRoomAreaBridge(enabled: boolean): void {
  const document = useEditorStore((state) => state.project?.document)
  useEffect(() => {
    if (!enabled || !document) return
    const byZone: Record<string, RoomAreaShown> = {}
    for (const [zoneId, { area, mode }] of Object.entries(roomAreasByZone(computeBuildingMeasurements(document), document))) {
      byZone[zoneId] = { area, convention: t(`measurements.areaMode.short.${mode}`) }
    }
    useRoomAreas.getState().setRoomAreas(byZone)
  }, [enabled, document])
  // En quittant le plan : plus de surfaces d'un autre projet.
  useEffect(() => () => useRoomAreas.getState().setRoomAreas({}), [])
}
