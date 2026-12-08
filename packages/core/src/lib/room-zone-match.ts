import { containsPoint } from './polygon-boolean'
import type { TopologyRoom } from './room-topology-index'

/** What the match reads from a zone (a scene `ZoneNode` fits). */
export type MatchableZone = {
  id: string
  boundaryWallIds?: readonly string[]
  boundarySeparatorIds?: readonly string[]
  seed?: [number, number] | null
  spaceRole?: string
  enclosureStatus?: string
  floor?: { support?: string } | null
}

/** Zones a detected room can belong to: closed rooms standing on their own floor, sorted by id. */
export function matchableRoomZones<Z extends MatchableZone>(zones: readonly Z[]): Z[] {
  return zones
    .filter(
      (zone) =>
        zone.spaceRole === 'room' &&
        zone.enclosureStatus !== 'open' &&
        zone.floor?.support !== 'open',
    )
    .sort((a, b) => a.id.localeCompare(b.id))
}

/**
 * The one rule tying each detected room of a level to its zone: same boundary walls and
 * separators, otherwise the zone whose seed lies in the room. Each zone is taken once, rooms in
 * topology order. `zones` comes from `matchableRoomZones`.
 */
export function matchRoomsToZones<Z extends MatchableZone>(
  rooms: readonly TopologyRoom[],
  zones: readonly Z[],
): { room: TopologyRoom; zone: Z }[] {
  const matched = new Set<string>()
  const pairs: { room: TopologyRoom; zone: Z }[] = []
  for (const room of rooms) {
    const boundaryIds = [...new Set(room.spans.map((span) => span.boundaryId))].sort().join('|')
    const available = zones.filter((zone) => !matched.has(zone.id))
    const zone =
      available.find(
        (zone) =>
          [...(zone.boundaryWallIds ?? []), ...(zone.boundarySeparatorIds ?? [])].sort().join('|') ===
          boundaryIds,
      ) ??
      available.find(
        (zone) =>
          !!zone.seed && containsPoint([{ outer: room.polygon, holes: room.holes }], zone.seed),
      )
    if (!zone) continue
    matched.add(zone.id)
    pairs.push({ room, zone })
  }
  return pairs
}
