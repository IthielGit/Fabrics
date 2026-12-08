/**
 * Sol intérieur des pièces de la scène (modèle de pièces du moteur, choix de l'utilisateur du
 * 2026-11-18). Une pièce fermée par des murs a pour contour l'axe de ses murs (`zone.polygon`) ;
 * son sol est ce contour moins l'emprise des murs, calculé par le moteur (`roomClearPolygon`). Les
 * métrés de Fabrics mesurent ce sol, comme avant quand la pièce était tracée sur les faces.
 *
 * Correspondance pièce → contour détecté : règle unique du moteur (`room-zone-match.ts`).
 */
import {
  area,
  createRoomTopologyIndex,
  matchableRoomZones,
  matchRoomsToZones,
  roomClearPolygon,
  type MultiPolygon,
  type TopologyRoom,
} from '@fabrics/core'
import type { SceneNodeData } from '../sceneTypes'

type Vec2 = [number, number]

interface RoomZone {
  id: string
  parentId: string | null
  spaceRole?: string
  autoFromWalls?: boolean
  boundaryWallIds?: string[]
  boundarySeparatorIds?: string[]
  seed?: Vec2
  enclosureStatus?: string
  floor?: { support?: string } | null
}

/** Contour extérieur du sol intérieur (m) de chaque pièce fermée par des murs, par id de zone.
 * Une pièce dont le sol est en plusieurs morceaux garde le plus grand (comme l'éditeur). La pièce
 * est reliée à son contour par la règle unique du moteur (`matchRoomsToZones`). */
export function roomClearOutlines(nodes: Readonly<Record<string, SceneNodeData>>): Map<string, Vec2[]> {
  const out = new Map<string, Vec2[]>()
  const levelIds = new Set(
    Object.values(nodes)
      .filter((n): n is SceneNodeData & RoomZone => n.type === 'zone' && n.spaceRole === 'room' && n.autoFromWalls === true)
      .map((zone) => zone.parentId)
      .filter((id): id is string => id !== null),
  )
  for (const levelId of levelIds) {
    const index = createRoomTopologyIndex()
    // Le moteur lit des nœuds validés ; la scène l'est (`setScene`).
    index.rebuildLevel(levelId, nodes as never)
    const rooms = (index.getLevelTopology(levelId)?.rooms ?? []) as TopologyRoom[]
    const zones = matchableRoomZones(
      Object.values(nodes).filter((n): n is SceneNodeData & RoomZone => n.type === 'zone' && n.parentId === levelId),
    )
    for (const { room, zone } of matchRoomsToZones(rooms, zones)) {
      if (zone.autoFromWalls !== true) continue
      const clear: MultiPolygon = roomClearPolygon(room)
      const largest = [...clear].sort((a, b) => area([b]) - area([a]))[0]
      if (largest) out.set(zone.id, largest.outer.map(([x, z]) => [x, z] as Vec2))
    }
  }
  return out
}
