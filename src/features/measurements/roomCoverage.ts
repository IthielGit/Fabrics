import { PLAN_CHECK_MIN_AREA, PLAN_CHECK_MIN_WIDTH } from '@fabrics/core/defaults'
import type { RoomElement, WallElement } from '../../types/document'
import { pointInRing, polygonCentroid, toPoints } from '../geometry/polygon'
import { polygonDifference } from '../scene/polygonOps'
import { createZoneFinders, type ZoneFinder } from '../scene/wallZones'
import type { Point } from '../geometry/viewport'

/**
 * Un morceau mal couvert : `gap` = surface entre les murs que la pièce ne couvre pas ;
 * `overflow` = partie de la pièce qui passe au-delà des murs.
 */
export interface CoveragePiece {
  kind: 'gap' | 'overflow'
  /** Contour du morceau, puis ses trous éventuels (points absolus, mm). */
  rings: Point[][]
  /** Surface en mm². */
  area: number
  /** Mur le plus proche du morceau (`null` si le morceau fait le tour de la pièce). */
  wallId: string | null
}

/** Un morceau au moins aussi large que cela (mm)… */
export const COVERAGE_MIN_WIDTH = Math.round(PLAN_CHECK_MIN_WIDTH * 1000)
/** … et au moins aussi grand (mm²) est signalé : seuils communs avec les outils de l'IA (U5d, B12). */
export const COVERAGE_MIN_AREA = Math.round(PLAN_CHECK_MIN_AREA * 1_000_000)

type RoomShape = Pick<RoomElement, 'points' | 'x' | 'y'>
type WallShape = Pick<WallElement, 'id' | 'points' | 'thickness' | 'x' | 'y'>

function shifted(flat: readonly number[], dx: number, dy: number): number[] {
  return flat.map((value, i) => value + (i % 2 === 0 ? dx : dy))
}

function distanceToPolyline(point: Point, polyline: readonly Point[]): number {
  let best = Infinity
  for (let i = 1; i < polyline.length; i++) {
    const a = polyline[i - 1]
    const b = polyline[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const lengthSquared = dx * dx + dy * dy
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared))
    best = Math.min(best, Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy)))
  }
  return best
}

interface Box {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

function boxOf(ps: readonly Point[]): Box {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of ps) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  return { minX, maxX, minY, maxY }
}

function boxesMeet(p: Box, q: Box): boolean {
  return p.minX <= q.maxX && q.minX <= p.maxX && p.minY <= q.maxY && q.minY <= p.maxY
}

/** Retire les points en double et les sommets alignés (après arrondi au mm). */
function dropCollinear(ring: readonly Point[]): Point[] {
  let points = ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length]
    return p.x !== q.x || p.y !== q.y
  })
  let changed = true
  while (changed && points.length > 3) {
    changed = false
    for (let i = 0; i < points.length; i++) {
      const a = points[(i + points.length - 1) % points.length]
      const b = points[i]
      const c = points[(i + 1) % points.length]
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
      const span = Math.hypot(c.x - a.x, c.y - a.y)
      if (span === 0 || Math.abs(cross) / span < 0.5) {
        points = points.filter((_, j) => j !== i)
        changed = true
        break
      }
    }
  }
  return points
}

/** Points d'essai à l'intérieur de la pièce : son centre de gravité, puis un point près de chaque côté. */
function probes(polygon: readonly Point[]): Point[] {
  const result: Point[] = []
  const centroid = polygonCentroid(polygon.flatMap((p) => [p.x, p.y]))
  if (centroid && pointInRing(centroid, polygon)) result.push(centroid)
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    const q = polygon[(i + 1) % polygon.length]
    const length = Math.hypot(q.x - p.x, q.y - p.y)
    if (length < 1) continue
    for (const side of [1, -1]) {
      const offset = Math.min(10, length / 4) * side
      const probe = { x: (p.x + q.x) / 2 - ((q.y - p.y) / length) * offset, y: (p.y + q.y) / 2 + ((q.x - p.x) / length) * offset }
      if (pointInRing(probe, polygon)) result.push(probe)
    }
  }
  return result
}

/** Vérifie la couverture de plusieurs pièces contre les mêmes murs (les graphes de zones sont préparés une fois). */
export interface CoverageChecker {
  /**
   * `others` : les autres pièces du niveau. Un espace couvert par une autre pièce (cuisine et séjour
   * dans la même zone, sans mur entre eux) n'est pas un manque. Un manque dans une zone partagée
   * n'est signalé qu'une fois, pour la première pièce contrôlée dans cette zone.
   */
  check(room: RoomShape, others?: readonly RoomShape[]): CoveragePiece[]
  /**
   * Correction automatique : contour de la pièce **ajusté aux faces des murs** qui l'entourent, moins
   * les autres pièces de la même zone (cuisine et séjour sans mur entre eux). Points absolus en mm
   * entiers, sans trou. `null` quand aucun ajustement sûr n'existe (pas de murs fermés autour, zone
   * coupée en plusieurs morceaux, contour à trous, ou contour déjà bon).
   */
  fitted(room: RoomShape, others?: readonly RoomShape[]): Point[] | null
}

/**
 * Prépare le contrôle « la pièce remplit-elle l'espace entre ses murs ? » pour un ensemble de murs
 * (ceux du niveau de la pièce). Deux références, pour ne pas signaler une pièce tracée à l'axe des
 * murs (D49 : contour tel que dessiné) :
 * - **manque** : zone fermée par les **faces** des murs autour de la pièce, moins la pièce ;
 * - **débord** : pièce moins la zone fermée par les **axes** des murs.
 * Une pièce tracée n'importe où entre les faces et les axes n'est donc jamais signalée.
 */
export function createCoverageChecker(walls: readonly WallShape[]): CoverageChecker {
  const placed = walls
    .filter((wall) => wall.points.length >= 4)
    .map((wall) => ({ id: wall.id, points: shifted(wall.points, wall.x, wall.y), thickness: wall.thickness }))
  let finders: { faces: ZoneFinder; axes: ZoneFinder } | null = null
  const axisLines = placed.map((wall) => ({ id: wall.id, line: toPoints(wall.points) }))

  const nearestWall = (piece: Point[][]): string | null => {
    if (piece.length > 1) return null // morceau en anneau : tout le tour de la pièce
    const centre = polygonCentroid(piece[0].flatMap((p) => [p.x, p.y]))
    if (!centre) return null
    let best: { id: string; distance: number } | null = null
    for (const { id, line } of axisLines) {
      const distance = distanceToPolyline(centre, line)
      if (!best || distance < best.distance) best = { id, distance }
    }
    return best?.id ?? null
  }

  const claimedZones = new Set<string>()
  // Contour et boîte de chaque pièce, calculés une fois (chaque pièce sert d'« autre » à toutes les
  // pièces du niveau : sans cela, le contrôle d'un niveau croît avec le carré du nombre de pièces).
  const shapes = new WeakMap<RoomShape, { polygon: Point[]; box: Box }>()
  const shapeOf = (room: RoomShape) => {
    let shape = shapes.get(room)
    if (!shape) {
      const polygon = toPoints(shifted(room.points, room.x, room.y))
      shape = { polygon, box: boxOf(polygon) }
      shapes.set(room, shape)
    }
    return shape
  }
  const zoneKey = (zone: readonly Point[]) => zone.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).sort().join(';')

  return {
    check(room, others = []) {
      if (placed.length === 0) return []
      const polygon = toPoints(shifted(room.points, room.x, room.y))
      if (polygon.length < 3) return []
      // Zones du moteur (U5c, B3) : contour le long des faces, et le long des axes des murs.
      finders ??= createZoneFinders(placed)
      const { faces, axes } = finders
      const candidates = probes(polygon)
      const inner = candidates.map((p) => faces.find(p)).find((r) => r !== null) ?? null
      // Pièce sans murs fermés autour : rien à contrôler.
      if (!inner) return []
      const outer = candidates.map((p) => axes.find(p)).find((r) => r !== null) ?? inner

      const pieces: CoveragePiece[] = []
      const keep = (kind: CoveragePiece['kind'], list: ReturnType<typeof polygonDifference>): number => {
        const before = pieces.length
        for (const piece of list) {
          const width = (2 * piece.area) / piece.perimeter
          if (width < COVERAGE_MIN_WIDTH || piece.area < COVERAGE_MIN_AREA) continue
          pieces.push({ kind, rings: piece.rings, area: piece.area, wallId: nearestWall(piece.rings) })
        }
        return pieces.length - before
      }
      const key = zoneKey(inner)
      if (!claimedZones.has(key)) {
        let gaps = polygonDifference(inner, polygon)
        const innerBox = boxOf(inner)
        for (const other of others) {
          if (other === room) continue
          const { polygon: otherPolygon, box } = shapeOf(other)
          if (otherPolygon.length < 3 || !boxesMeet(innerBox, box)) continue
          gaps = gaps.flatMap((piece) => polygonDifference(piece.rings, otherPolygon))
        }
        if (keep('gap', gaps) > 0) claimedZones.add(key)
      }
      keep('overflow', polygonDifference(polygon, outer))
      return pieces
    },
    fitted(room, others = []) {
      if (placed.length === 0) return null
      const polygon = toPoints(shifted(room.points, room.x, room.y))
      if (polygon.length < 3) return null
      finders ??= createZoneFinders(placed)
      const { faces } = finders
      const candidates = probes(polygon)
      const inner = candidates.map((p) => faces.find(p)).find((r) => r !== null) ?? null
      if (!inner) return null
      // Zone entre les faces, moins les autres pièces qui la partagent.
      let zone: Point[][][] = [[inner]]
      const innerBox = boxOf(inner)
      for (const other of others) {
        if (other === room) continue
        const { polygon: otherPolygon, box } = shapeOf(other)
        if (otherPolygon.length < 3 || !boxesMeet(innerBox, box)) continue
        zone = zone.flatMap((rings) => polygonDifference(rings, otherPolygon).map((piece) => piece.rings))
      }
      // Le morceau qui contient la pièce (un de ses points d'essai) ; sans trou, sinon le choix revient à l'utilisateur.
      const inside = (rings: Point[][], p: Point) => pointInRing(p, rings[0]) && !rings.slice(1).some((hole) => pointInRing(p, hole))
      const target = zone.find((rings) => candidates.some((p) => inside(rings, p)))
      if (!target || target.length !== 1) return null
      const result = dropCollinear(target[0].map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })))
      if (result.length < 3) return null
      // Contour déjà bon (au mm près) : rien à corriger.
      const lost = polygonDifference(result, polygon).reduce((sum, piece) => sum + piece.area, 0)
      const extra = polygonDifference(polygon, result).reduce((sum, piece) => sum + piece.area, 0)
      return lost + extra < 1 ? null : result
    },
  }
}

/**
 * Morceaux d'espace entre les murs que la pièce ne couvre pas, et parties de la pièce au-delà des
 * murs, au-dessus des seuils (`COVERAGE_MIN_WIDTH` et `COVERAGE_MIN_AREA`). Rien n'est corrigé.
 * Pour plusieurs pièces sur les mêmes murs, préférer `createCoverageChecker`.
 */
export function roomCoverageGaps(
  room: RoomShape,
  walls: readonly WallShape[],
  others: readonly RoomShape[] = [],
): CoveragePiece[] {
  return createCoverageChecker(walls).check(room, others)
}
