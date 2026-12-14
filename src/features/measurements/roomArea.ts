/**
 * Surface d'une pièce selon la convention du projet (M24 ter A1) : **seul calcul** de la surface
 * affichée d'une pièce. L'étiquette du plan, le panneau de la pièce, les Métrés et les plans exportés
 * la lisent ici ; aucun autre code ne choisit entre surface à l'axe et sol intérieur (garde :
 * `roomArea.test.ts`).
 *
 * - `interior` : sol intérieur entre les faces des murs, moins les trémies (`RoomMeasure.netArea`) ;
 * - `axis` : contour à l'axe des murs (contour de la zone dans la scène) ;
 * - `habitable` : sol intérieur moins ce qui est sous 1800 mm de hauteur (`RoomMeasure.habitableArea`).
 */
import type { CanvasElement, FabricsDocument, PlanSettings, RoomAreaMode, RoomElement } from '../../types/document'
import { polygonArea } from '../geometry/polygon'
import { nodeIdOf } from '../scene/migrate/nodeIds'
import type { BuildingMeasurements, RoomMeasure } from './measurements'

export const ROOM_AREA_MODES: readonly RoomAreaMode[] = ['interior', 'axis', 'habitable']
export const DEFAULT_ROOM_AREA_MODE: RoomAreaMode = 'interior'

/** Les trois surfaces d'une pièce, en mm². */
export type RoomAreas = Record<RoomAreaMode, number>

/** Convention du projet ; absente ou inconnue : intérieur. */
export function roomAreaModeOf(plan: Pick<PlanSettings, 'areaMode'> | undefined): RoomAreaMode {
  const mode = plan?.areaMode
  return mode && ROOM_AREA_MODES.includes(mode) ? mode : DEFAULT_ROOM_AREA_MODE
}

/** Les trois surfaces d'une pièce mesurée. Sans contour à l'axe (pièce hors scène) : son contour. */
export function roomAreas(room: RoomMeasure, element: Pick<RoomElement, 'axisPoints'> | undefined): RoomAreas {
  return {
    interior: room.netArea,
    axis: element?.axisPoints ? polygonArea(element.axisPoints) : room.area,
    habitable: room.habitableArea,
  }
}

/** Identifiant du nœud `zone` d'une pièce : celui lu dans la scène, sinon celui que la scène lui donnera. */
export function zoneIdOfRoom(room: Pick<RoomElement, 'id' | 'zoneId'>): string {
  return room.zoneId ?? nodeIdOf('zone', room.id)
}

export interface RoomAreaReading {
  roomId: string
  zoneId: string
  levelId: string
  areas: RoomAreas
}

/** Surfaces de toutes les pièces du bâtiment, dans l'ordre des métrés. */
export function roomAreaReadings(
  building: BuildingMeasurements,
  elements: readonly CanvasElement[],
): RoomAreaReading[] {
  const rooms = new Map(
    elements.filter((el): el is RoomElement => el.type === 'room').map((room) => [room.id, room]),
  )
  return building.levels.flatMap(({ level, measurements }) =>
    measurements.rooms.map((measure) => {
      const element = rooms.get(measure.id)
      return {
        roomId: measure.id,
        zoneId: zoneIdOfRoom(element ?? { id: measure.id }),
        levelId: level.id,
        areas: roomAreas(measure, element),
      }
    }),
  )
}

/** La surface d'une pièce dans la convention du projet (mm²). */
export function roomAreaIn(areas: RoomAreas, mode: RoomAreaMode): number {
  return areas[mode]
}

/** Surface de chaque pièce dans la convention du projet, par identifiant de pièce (mm²). */
export function roomAreaByRoomId(
  building: BuildingMeasurements,
  document: Pick<FabricsDocument, 'elements' | 'plan'>,
): Map<string, number> {
  const mode = roomAreaModeOf(document.plan)
  return new Map(
    roomAreaReadings(building, document.elements).map((reading) => [reading.roomId, roomAreaIn(reading.areas, mode)]),
  )
}

/**
 * Ce que l'étiquette de chaque pièce affiche, par identifiant de zone : sa surface (m²) dans la
 * convention du projet et cette convention. Écrit dans l'éditeur par `useRoomAreaBridge` ; les
 * étiquettes ne calculent rien elles-mêmes.
 */
export function roomAreasByZone(
  building: BuildingMeasurements,
  document: Pick<FabricsDocument, 'elements' | 'plan'>,
): Record<string, { area: number; mode: RoomAreaMode }> {
  const mode = roomAreaModeOf(document.plan)
  const out: Record<string, { area: number; mode: RoomAreaMode }> = {}
  for (const reading of roomAreaReadings(building, document.elements)) {
    out[reading.zoneId] = { area: roomAreaIn(reading.areas, mode) / MM2_PER_M2, mode }
  }
  return out
}

const MM2_PER_M2 = 1_000_000
