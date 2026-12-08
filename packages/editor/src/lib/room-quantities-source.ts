/**
 * Room quantities shown in the room inspector, supplied by the host's quantity takeoff (the
 * traceable metrés of the application). One owner per number: area, perimeter, floor and volume
 * come from the takeoff; the inspector only displays them. The host sets the source once at
 * bootstrap, before the editor renders: it is a React hook, so it must never change afterwards.
 */

/** In m² (areas), m (perimeter) and m³ (volume). */
export type RoomQuantities = {
  area: number
  perimeter: number
  floorArea: number
  volume: number | null
}

export type RoomQuantitiesHook = (zoneId: string | null) => RoomQuantities | null

let source: RoomQuantitiesHook | null = null

export function setRoomQuantitiesSource(next: RoomQuantitiesHook | null): void {
  source = next
}

export function getRoomQuantitiesSource(): RoomQuantitiesHook | null {
  return source
}
