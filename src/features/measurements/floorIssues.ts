/**
 * Parties du sol en erreur, à colorer en rouge sur le plan (demande de l'utilisateur du 2026-12-13 :
 * aucun sol coloré, sauf la partie fautive). Elles viennent des contrôles des pièces (`warnings.ts`) :
 * manque ou débord d'une pièce le long des murs (la surface exacte), recouvrement de deux pièces (la
 * surface commune), pièce dont le contour se croise ou dont un vide déborde (la pièce). Fonction pure,
 * coordonnées en mm du plan.
 */
import type { CanvasElement, RoomElement } from '../../types/document'
import type { Point } from '../geometry/viewport'
import { polygonIntersection } from '../scene/polygonOps'
import type { MetresWarning } from './warnings'

/** Une surface en erreur : contour extérieur, puis ses trous éventuels. */
export type FloorIssueArea = Point[][]

function roomRing(room: RoomElement): Point[] {
  const ring: Point[] = []
  for (let i = 0; i + 1 < room.points.length; i += 2) ring.push({ x: room.points[i] + room.x, y: room.points[i + 1] + room.y })
  return ring
}

/** Surfaces du sol en erreur sur un niveau, d'après les contrôles déjà calculés. */
export function floorIssueAreas(
  warnings: readonly MetresWarning[],
  elements: readonly CanvasElement[],
  levelId: string,
): FloorIssueArea[] {
  const rooms = new Map<string, RoomElement>()
  for (const element of elements) if (element.type === 'room') rooms.set(element.id, element)
  const ringOf = (id: string): Point[] | null => {
    const room = rooms.get(id)
    const ring = room ? roomRing(room) : null
    return ring && ring.length >= 3 ? ring : null
  }

  const areas: FloorIssueArea[] = []
  for (const warning of warnings) {
    if (!('levelId' in warning) || warning.levelId !== levelId) continue
    if (warning.kind === 'coverageGap' || warning.kind === 'coverageOverflow') {
      if ((warning.rings[0]?.length ?? 0) >= 3) areas.push(warning.rings)
    } else if (warning.kind === 'roomOverlap') {
      const rings = warning.roomIds.map(ringOf)
      for (let i = 0; i < rings.length; i++) {
        for (let j = i + 1; j < rings.length; j++) {
          const a = rings[i]
          const b = rings[j]
          if (!a || !b) continue
          for (const piece of polygonIntersection(a, b)) if (piece.area > 0) areas.push(piece.rings)
        }
      }
    } else if (warning.kind === 'roomSelfIntersecting' || warning.kind === 'voidOverflow') {
      const ring = ringOf(warning.roomId)
      if (ring) areas.push([ring])
    }
  }
  return areas
}
