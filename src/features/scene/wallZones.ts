/**
 * Zones fermées par les murs d'un niveau (M24 bis, U5c, B3) : celles que le moteur détecte pour créer les
 * pièces (`extractRooms`, contour le long des axes des murs), seule source. Le contour le long des faces
 * est cette zone moins les contours des murs (`wallOutlines`, moteur). Entrée et sortie en mm.
 */
import { extractRooms, type WallNode } from '@fabrics/core'
import { pointInRing, ringArea } from '../geometry/polygon'
import type { Point } from '../geometry/viewport'
import { polygonDifference } from './polygonOps'
import { wallOutlines } from './wallOutlines'

/** Cherche la zone fermée par les murs autour d'un point. */
export interface ZoneFinder {
  /** Contour de la zone qui contient `point`, ou `null` (point dans un mur, dehors, zone ouverte). */
  find(point: Point): Point[] | null
}

interface ZoneWall {
  id: string
  /** Axe du mur : `[x1, y1, x2, y2, …]` (mm). */
  points: readonly number[]
  /** Épaisseur (mm). */
  thickness: number
}

interface Zone {
  polygon: Point[]
  area: number
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const toMm = (value: number) => Math.round(value * 1e7) / 1e4

function wallNodes(walls: readonly ZoneWall[]): WallNode[] {
  const nodes: WallNode[] = []
  for (const wall of walls) {
    for (let i = 0; i + 3 < wall.points.length; i += 2) {
      const start: [number, number] = [wall.points[i] / 1000, wall.points[i + 1] / 1000]
      const end: [number, number] = [wall.points[i + 2] / 1000, wall.points[i + 3] / 1000]
      if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1e-9) continue
      nodes.push({
        id: `${wall.id}\u0000${i / 2}`,
        type: 'wall',
        start,
        end,
        thickness: wall.thickness / 1000,
      } as WallNode)
    }
  }
  return nodes
}

/** Zone d'un contour en mm. */
function zoneOf(polygon: Point[]): Zone {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const a of polygon) {
    minX = Math.min(minX, a.x)
    minY = Math.min(minY, a.y)
    maxX = Math.max(maxX, a.x)
    maxY = Math.max(maxY, a.y)
  }
  return { polygon, area: ringArea(polygon), minX, minY, maxX, maxY }
}


/** La plus petite zone qui contient le point. */
function zoneAt(zones: readonly Zone[], point: Point): Zone | null {
  let best: Zone | null = null
  for (const zone of zones) {
    if (best && zone.area >= best.area) continue
    if (point.x < zone.minX || point.x > zone.maxX || point.y < zone.minY || point.y > zone.maxY) continue
    if (pointInRing(point, zone.polygon)) best = zone
  }
  return best
}

/** Zones fermées par ces murs : `faces` (contour le long des faces), `axes` (le long des axes). */
export function createZoneFinders(walls: readonly ZoneWall[]): { faces: ZoneFinder; axes: ZoneFinder } {
  const zones = extractRooms(wallNodes(walls)).map((room) =>
    zoneOf(room.referencePolygon.map(([x, y]) => ({ x: toMm(x), y: toMm(y) }))),
  )
  const bodies = [...wallOutlines(walls).values()].flatMap((outline) => outline.sides.map((side) => zoneOf(side.polygon)))
  // Zone le long des faces : la zone à l'axe moins les murs qui la touchent (calculée une fois par zone).
  const inner = new Map<Zone, Point[][][]>()
  const innerOf = (zone: Zone) => {
    let pieces = inner.get(zone)
    if (!pieces) {
      pieces = [[zone.polygon]]
      for (const body of bodies) {
        if (body.maxX < zone.minX || body.minX > zone.maxX || body.maxY < zone.minY || body.minY > zone.maxY) continue
        pieces = pieces.flatMap((piece) => polygonDifference(piece, body.polygon).map((p) => p.rings))
      }
      inner.set(zone, pieces)
    }
    return pieces
  }
  return {
    axes: {
      find(point) {
        return zoneAt(zones, point)?.polygon.map((p) => ({ ...p })) ?? null
      },
    },
    faces: {
      find(point) {
        const zone = zoneAt(zones, point)
        if (!zone) return null
        const piece = innerOf(zone).find((rings) => pointInRing(point, rings[0]) && !rings.slice(1).some((hole) => pointInRing(point, hole)))
        return piece ? piece[0].map((p) => ({ ...p })) : null
      },
    },
  }
}
