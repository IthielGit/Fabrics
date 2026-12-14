import { create } from 'zustand'

/**
 * The area each room shows, supplied by the host's quantity takeoff (M24 ter A1). One owner per
 * number: the host computes every room's area in the project's convention (interior, wall axis or
 * habitable) and writes it here; room labels, the room panel and the selected zone's area label only
 * display it. They never pick a convention or measure a polygon themselves, so the plan and the
 * takeoff cannot disagree.
 */
export type RoomAreaShown = {
  /** In m². */
  area: number
  /** The convention, short and already translated (`int.`, `axe`, `hab.`). */
  convention: string
}

type RoomAreasState = {
  /** By zone node id. Empty when no host supplies areas (the editor alone, tests). */
  byZone: Readonly<Record<string, RoomAreaShown>>
  setRoomAreas: (byZone: Readonly<Record<string, RoomAreaShown>>) => void
}

const useRoomAreas = create<RoomAreasState>((set) => ({
  byZone: {},
  setRoomAreas: (byZone) => set({ byZone }),
}))

export default useRoomAreas

/**
 * The area to show for a zone: the host's when it supplies one, otherwise the drawn outline's
 * (`fallback`, m², with no convention), for the editor running without a host.
 */
export function roomAreaShown(
  byZone: Readonly<Record<string, RoomAreaShown>>,
  zoneId: string,
  fallback: number,
): { area: number; convention: string | null } {
  const shown = byZone[zoneId]
  return shown ? shown : { area: fallback, convention: null }
}

/** `roomAreaShown` read from the store, for a React component. */
export function useRoomAreaShown(zoneId: string, fallback: number) {
  const shown = useRoomAreas((state) => state.byZone[zoneId])
  return shown ? shown : { area: fallback, convention: null }
}
