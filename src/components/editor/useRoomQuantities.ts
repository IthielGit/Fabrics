/**
 * Quantités de la pièce sélectionnée pour l'inspecteur de l'éditeur (M24 bis U5d, B10) : surface,
 * périmètre, sol et volume viennent des métrés de Fabrics (traçables), pas d'un second calcul.
 * Branché une fois au démarrage de l'éditeur (`setRoomQuantitiesSource`).
 */
import type { RoomQuantities } from '@fabrics/editor'
import { useMemo } from 'react'
import { computeBuildingMeasurements } from '../../features/measurements/measurements'
import { zoneIdOfRoom } from '../../features/measurements/roomArea'
import { useEditorStore } from '../../stores/editorStore'

const MM2_PER_M2 = 1_000_000
const MM3_PER_M3 = 1_000_000_000

export function useRoomQuantities(zoneId: string | null): RoomQuantities | null {
  // Le document entier : les métrés gardent en mémoire leur dernier calcul (`memoizeRecent`).
  const doc = useEditorStore((state) => state.project?.document)
  const rooms = useMemo(() => (doc ? computeBuildingMeasurements(doc).total.rooms : []), [doc])
  return useMemo(() => {
    // La pièce de la zone : `zone_<id>` pour une pièce venue d'un plan Fabrics (M24 ter A1, `zoneIdOfRoom`).
    const element = zoneId
      ? doc?.elements.find((el) => el.type === 'room' && zoneIdOfRoom(el) === zoneId)
      : undefined
    const room = element ? rooms.find((r) => r.id === element.id) : undefined
    if (!room) return null
    return {
      area: room.area / MM2_PER_M2,
      perimeter: room.perimeter / 1000,
      floorArea: room.netArea / MM2_PER_M2,
      volume: room.ceilingHeight === null ? null : (room.netArea * room.ceilingHeight) / MM3_PER_M3,
    }
  }, [doc, rooms, zoneId])
}
