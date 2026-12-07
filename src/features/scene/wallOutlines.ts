/**
 * Contours des murs vus en plan (M24 bis, U5c, A2) : angles et raccords en T calculés par le moteur
 * (`calculateLevelMiters`, `getWallPlanFootprint`), le même calcul que la 3D et l'éditeur. Métrés, IFC,
 * DXF et cotes lisent ces contours ; il n'y a plus de calcul d'angles propre aux métrés.
 * Entrée et sortie en mm (lecture du plan), calcul en m comme la scène.
 */
import {
  calculateLevelMiters,
  getWallMiterBoundaryPoints,
  getWallPlanFootprint,
  type WallMiterData,
  type WallNode,
} from '@fabrics/core'
import type { WallElement } from '../../types/document'
import { polygonArea } from '../geometry/polygon'
import type { Point } from '../geometry/viewport'

/** Un côté de mur : son contour, et ses deux faces le long de l'axe (gauche = normale `(-dy, dx)`). */
export interface WallSideOutline {
  /** Rang du côté dans le tracé (celui de `wallSegment`). */
  index: number
  /** Contour fermé du côté, raccords compris (mm). */
  polygon: Point[]
  /** Surface du contour (mm²). */
  area: number
  left: [Point, Point]
  right: [Point, Point]
}

export interface WallOutline {
  /** Un contour par côté du tracé, dans l'ordre (vide pour un mur réduit à un point). */
  sides: WallSideOutline[]
  /** Longueur de face recouverte par les murs qui s'y raccordent en T (mm). */
  coveredFace: number
}

/** Un mur du plan : axe `[x1, y1, x2, y2, …]` et épaisseur, en mm. */
type MinimalWall = Pick<WallElement, 'id' | 'thickness'> & { points: readonly number[] }

const SEPARATOR = '\u0000'
/** m → mm, arrondi au dix-millième de mm : retire le bruit du passage par les m, sans effet sur les métrés. */
const toMm = (value: number) => Math.round(value * 1e7) / 1e4
const mm = (p: { x: number; y: number }): Point => ({ x: toMm(p.x), y: toMm(p.y) })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function sideNodes(wall: MinimalWall): WallNode[] {
  const nodes: WallNode[] = []
  for (let i = 0; i + 3 < wall.points.length; i += 2) {
    const start: [number, number] = [wall.points[i] / 1000, wall.points[i + 1] / 1000]
    const end: [number, number] = [wall.points[i + 2] / 1000, wall.points[i + 3] / 1000]
    // Un point doublé (double-clic) ne fait pas de côté.
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1e-9) continue
    nodes.push({ id: `${wall.id}${SEPARATOR}${i / 2}`, start, end, thickness: wall.thickness / 1000 } as WallNode)
  }
  return nodes
}

function wallIdOf(nodeId: string): string {
  return nodeId.slice(0, nodeId.lastIndexOf(SEPARATOR))
}

/** Faces recouvertes : à un T, le bout du mur raccordé couvre la face du mur traversé. */
function coveredFaces(miters: WallMiterData): Map<string, number> {
  const covered = new Map<string, number>()
  for (const [key, junction] of miters.junctions) {
    const host = junction.connectedWalls.find((entry) => entry.endType === 'passthrough')
    if (!host) continue
    const ends = miters.junctionData.get(key)
    for (const entry of junction.connectedWalls) {
      if (entry.endType === 'passthrough') continue
      const edges = ends?.get(entry.wall.id)
      if (!edges?.left || !edges.right) continue
      const hostId = wallIdOf(host.wall.id)
      covered.set(hostId, (covered.get(hostId) ?? 0) + distance(mm(edges.left), mm(edges.right)))
    }
  }
  return covered
}

/** Contours des murs d'un même niveau, par identifiant de mur. Les murs se raccordent entre eux. */
export function wallOutlines(walls: readonly MinimalWall[]): Map<string, WallOutline> {
  const nodes = walls.flatMap(sideNodes)
  const miters = calculateLevelMiters(nodes)
  const covered = coveredFaces(miters)
  const out = new Map<string, WallOutline>()
  for (const wall of walls) out.set(wall.id, { sides: [], coveredFace: covered.get(wall.id) ?? 0 })
  for (const node of nodes) {
    const bounds = getWallMiterBoundaryPoints(node, miters)
    const polygon = getWallPlanFootprint(node, miters).map(mm)
    if (!bounds || polygon.length < 3) continue
    out.get(wallIdOf(node.id))!.sides.push({
      index: Number(node.id.slice(node.id.lastIndexOf(SEPARATOR) + 1)),
      polygon,
      area: polygonArea(polygon.flatMap((p) => [p.x, p.y])),
      left: [mm(bounds.startLeft), mm(bounds.endLeft)],
      right: [mm(bounds.startRight), mm(bounds.endRight)],
    })
  }
  return out
}

/** Longueur des deux faces d'un mur, moins la part recouverte par les murs raccordés en T (mm). */
export function visibleFacesLength(outline: WallOutline): number {
  const faces = outline.sides.reduce((sum, side) => sum + distance(...side.left) + distance(...side.right), 0)
  return Math.max(0, faces - outline.coveredFace)
}
