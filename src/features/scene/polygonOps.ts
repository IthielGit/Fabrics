/**
 * Opérations sur les polygones du plan (M24 bis, U5c, B3) : différence et intersection du moteur
 * (`polygon-boolean.ts`), seule source. Entrée et sortie en mm (lecture du plan). Le moteur arrondit au
 * dix-millième d'unité : il calcule ici directement en mm (au dix-millième de mm), sans passer par les m.
 */
import { difference, intersection, type MultiPolygon, type Ring } from '@fabrics/core'
import { ringArea } from '../geometry/polygon'
import type { Point } from '../geometry/viewport'

/** Un morceau de polygone : contour extérieur, puis ses trous éventuels. */
export interface PolygonPiece {
  rings: Point[][]
  /** Surface (mm²), trous retirés. */
  area: number
  /** Longueur de tous les contours (mm). */
  perimeter: number
}

/** Un contour, ou un contour suivi de ses trous. */
export type RingsInput = readonly Point[] | readonly (readonly Point[])[]

function ringsOf(input: RingsInput): readonly (readonly Point[])[] {
  return (input.length > 0 && Array.isArray(input[0]) ? input : [input]) as readonly (readonly Point[])[]
}

function toRing(ring: readonly Point[]): Ring {
  return ring.map((p) => [p.x, p.y])
}

function toPolygon(input: RingsInput) {
  const [outer, ...holes] = ringsOf(input)
  return { outer: toRing(outer ?? []), holes: holes.map(toRing) }
}


function ringLength(ring: readonly Point[]): number {
  let total = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    total += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return total
}

function piecesOf(multi: MultiPolygon): PolygonPiece[] {
  return multi.map(({ outer, holes }) => {
    const rings = [outer, ...holes].map((ring) => ring.map(([x, y]) => ({ x, y })))
    const area = ringArea(rings[0]) - rings.slice(1).reduce((sum, ring) => sum + ringArea(ring), 0)
    return { rings, area, perimeter: rings.reduce((sum, ring) => sum + ringLength(ring), 0) }
  })
}

/** Morceaux de `a` hors de `b` (A − B). Un morceau peut avoir des trous. */
export function polygonDifference(a: RingsInput, b: RingsInput): PolygonPiece[] {
  if ((ringsOf(a)[0]?.length ?? 0) < 3) return []
  if ((ringsOf(b)[0]?.length ?? 0) < 3) return piecesOf(difference(toPolygon(a), []))
  return piecesOf(difference(toPolygon(a), toPolygon(b)))
}

/** Morceaux communs à `a` et `b`. */
export function polygonIntersection(a: RingsInput, b: RingsInput): PolygonPiece[] {
  if ((ringsOf(a)[0]?.length ?? 0) < 3 || (ringsOf(b)[0]?.length ?? 0) < 3) return []
  return piecesOf(intersection(toPolygon(a), toPolygon(b)))
}
