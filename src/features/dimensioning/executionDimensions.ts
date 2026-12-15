import type { CanvasElement, DimensionChainSettings, Level, RoomAreaMode, WallElement } from '../../types/document'
import { flattenPoints, polygonCentroid } from '../geometry/polygon'
import { axisAlignedRectangle, type Measurements } from '../measurements/measurements'
import { roomDimensionsText } from '../measurements/clientView'
import { DEFAULT_ROOM_AREA_MODE, roomAreaIn, roomAreas } from '../measurements/roomArea'
import { stairFootprint } from '../stairs/stairs'
import type { StairVoid } from '../stairs/voids'
import { formatAreaShort, formatCmValue } from '../units/format'
import { wallsOuterBox } from './clientDimensions'
import { DEFAULT_FACADE_OPTIONS, facadeChains, type FacadeChainOptions } from './facadeChains'
import { openingLabels } from './openingLabels'
import type { AutoAnnotations, AutoDimension, AutoLabel } from './types'

/**
 * Cotes **Exécution** d'un niveau (M10 ter lot B), au nu brut des murs (D38) :
 * - les trois chaînes de chaque façade (`facadeChains`) ;
 * - dans chaque pièce, une cote de largeur et une de profondeur au nu des murs (D20-9, M20) ;
 * - chaque baie en dimensions brutes de maçonnerie (D39), au format de la référence de l'utilisateur
 *   (D20-9) : porte `PP: 900 x 2100`, fenêtre `1500 x 1000` et allège `All. 1100` ; les repères `P01`,
 *   `F01` restent dans les métrés ;
 * - chaque pièce : nom et surface (D20-9 ; altitudes dans les métrés et sur les coupes) ;
 * - les plateformes (altitude du dessus), les trémies (dimensions) et les escaliers (nombre de
 *   contremarches, hauteur, giron).
 * Les nombres viennent des métrés et des repères : plan et métrés d'exécution ne se contredisent pas.
 */
export interface ExecutionLabels {
  /** « All. 900 ». */
  sill: (mm: number) => string
  /** Porte ou baie : « PP: 900 x 2100 ». */
  door: (width: number, height: number) => string
  /** Fenêtre : « 1500 x 1000 ». */
  window: (width: number, height: number) => string
  /** « Sol ±0 ». */
  floor: (altitude: string) => string
  /** « Dalle +2700 ». */
  slab: (altitude: string) => string
  /** « +2650 sous plafond ». */
  ceiling: (altitude: string) => string
  /** « N » : lettre de la flèche du nord. */
  north: string
  /** « E », « S », « O » : les autres lettres de la rose des vents (sans elles, seul le N est écrit). */
  east?: string
  south?: string
  west?: string
  /** « Niveau RDC (±0) » : repère de niveau du plan. */
  levelMark: (levelName: string, altitude: string) => string
  /** « Trémie ». */
  stairVoid: string
  /** « 16 CM × 175 ». */
  risers: (count: number, height: number) => string
  /** « Giron 260 ». */
  tread: (mm: number) => string
}

export interface ExecutionContext {
  level: Level
  /** Niveau juste au-dessus (altitude de la dalle haute) ; absent : haut des murs du niveau. */
  levelAbove?: Level
  measurements: Pick<Measurements, 'rooms' | 'stairs'>
  /** Trémies qui percent ce niveau. */
  voids: readonly StairVoid[]
  labels: ExecutionLabels
  /** Convention de la surface des pièces (M24 ter A1) ; absente : intérieur. */
  areaMode?: RoomAreaMode
  /** Chaînes de cotes masquées ou déplacées à la main (M24 ter C1) ; absent : toutes, à leur place. */
  chains?: DimensionChainSettings
}

export interface ExecutionOptions extends FacadeChainOptions {
  /** Distance entre le centre d'une pièce et ses cotes de largeur et de profondeur, en mm (pour ne pas couvrir le nom). */
  innerShift: number
  /** Distance entre la face d'un mur et l'étiquette d'une ouverture, en mm. */
  openingLabelGap: number
}

export const DEFAULT_EXECUTION_OPTIONS: ExecutionOptions = {
  ...DEFAULT_FACADE_OPTIONS,
  innerShift: 700,
  openingLabelGap: 200,
}

/** Rectangle qui englobe une liste de points `[x1, y1, x2, y2, …]`. */
function pointsBox(flat: readonly number[]) {
  const xs = flat.filter((_, i) => i % 2 === 0)
  const ys = flat.filter((_, i) => i % 2 === 1)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

/**
 * Zone où l'étiquette d'un escalier ou d'une trémie doit rester : son emprise élargie de 50 cm. Elle
 * peut s'écarter d'un mur ou d'une cote, sans partir hors du bâtiment (2026-12-13).
 */
function around(flat: readonly number[]) {
  const box = pointsBox(flat)
  const margin = 500
  return { minX: box.minX - margin, minY: box.minY - margin, maxX: box.maxX + margin, maxY: box.maxY + margin }
}

/** Altitude en cm (calcul en mm), avec son signe : `±0`, `+285`, `-45`. */
export function formatAltitude(mm: number): string {
  const cm = formatCmValue(mm)
  if (cm === '0') return '±0'
  return cm.startsWith('-') ? cm : `+${cm}`
}


/**
 * Intervalle intérieur d'une pièce (polygone `[x1, y1, …]`) sur une ligne horizontale (`y = at`) ou
 * verticale (`x = at`) : celui qui contient `around`, sinon le plus long ; `null` si la ligne ne
 * traverse pas la pièce. Sert à la cote de largeur et de profondeur de chaque pièce (D20-9).
 */
export function roomChord(
  flat: readonly number[],
  direction: 'horizontal' | 'vertical',
  at: number,
  around: number,
): [number, number] | null {
  const hits: number[] = []
  const n = flat.length / 2
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [flat[2 * i], flat[2 * i + 1]]
    const [bx, by] = [flat[(2 * i + 2) % flat.length], flat[(2 * i + 3) % flat.length]]
    // Coordonnée « en travers » de la ligne (c) et « le long » (s).
    const [ca, cb, sa, sb] = direction === 'horizontal' ? [ay, by, ax, bx] : [ax, bx, ay, by]
    if (ca === cb || at < Math.min(ca, cb) || at >= Math.max(ca, cb)) continue
    hits.push(sa + ((at - ca) / (cb - ca)) * (sb - sa))
  }
  hits.sort((x, y) => x - y)
  const spans: [number, number][] = []
  for (let k = 0; k + 1 < hits.length; k += 2) if (hits[k + 1] - hits[k] > 1) spans.push([hits[k], hits[k + 1]])
  if (spans.length === 0) return null
  return spans.find(([lo, hi]) => around >= lo && around <= hi) ?? spans.reduce((best, sp) => (sp[1] - sp[0] > best[1] - best[0] ? sp : best))
}

export function executionDimensions(
  elements: readonly CanvasElement[],
  context: ExecutionContext,
  options: ExecutionOptions = DEFAULT_EXECUTION_OPTIONS,
): AutoAnnotations {
  const { level, measurements, voids, labels } = context
  const visible = elements.filter((el) => !el.hidden)
  const walls = visible.filter((el): el is WallElement => el.type === 'wall')
  const dimensions: AutoDimension[] = [...facadeChains(visible, options, context.chains)]
  const result: AutoLabel[] = []

  // Pièces : nom et surface ; une cote de largeur et une de profondeur, au nu des murs.
  const roomById = new Map(measurements.rooms.map((room) => [room.id, room]))
  for (const room of visible) {
    if (room.type !== 'room') continue
    const centre = polygonCentroid(room.points)
    const measure = roomById.get(room.id)
    if (!centre || !measure) continue
    // M24 ter C4 : l'étiquette déplacée à la main dans l'éditeur l'est aussi sur la planche.
    const [dx, dy] = room.labelOffset ?? [0, 0]
    result.push({
      id: `room-${room.id}`,
      x: centre.x + dx,
      y: centre.y + dy,
      lines: [room.name, formatAreaShort(roomAreaIn(roomAreas(measure, room), context.areaMode ?? DEFAULT_ROOM_AREA_MODE))],
      bounds: pointsBox(room.points),
    })
    for (const direction of ['horizontal', 'vertical'] as const) {
      const at = direction === 'horizontal' ? centre.y + options.innerShift : centre.x + options.innerShift
      const around = direction === 'horizontal' ? centre.x : centre.y
      const chord = roomChord(room.points, direction, at, around)
      if (!chord) continue
      const [lo, hi] = chord
      const points: [number, number, number, number] = direction === 'horizontal' ? [lo, at, hi, at] : [at, lo, at, hi]
      dimensions.push({ id: `room-${room.id}-${direction === 'horizontal' ? 'width' : 'depth'}`, points, offset: 0 })
    }
  }

  // Ouvertures : baie brute « largeur x hauteur » et allège, le long du mur, côté extérieur.
  result.push(...openingLabels(visible, labels, options.openingLabelGap, wallsOuterBox(walls)))

  // Plateformes : altitude du dessus.
  for (const platform of visible) {
    if (platform.type !== 'platform') continue
    const centre = polygonCentroid(platform.points)
    if (!centre) continue
    result.push({
      id: `platform-${platform.id}`,
      x: centre.x,
      y: centre.y,
      lines: [platform.name, labels.floor(formatAltitude(level.elevation + platform.elevation))],
    })
  }

  // Trémies qui percent ce niveau : nom et dimensions (rectangle) ou une cote par côté.
  for (const stairVoid of voids) {
    const flat = flattenPoints(stairVoid.polygon)
    const centre = polygonCentroid(flat)
    if (!centre) continue
    const size = axisAlignedRectangle(flat)
    const lines = [labels.stairVoid]
    if (size) lines.push(roomDimensionsText(size))
    else {
      for (let i = 0; i < stairVoid.polygon.length; i++) {
        const a = stairVoid.polygon[i]
        const b = stairVoid.polygon[(i + 1) % stairVoid.polygon.length]
        dimensions.push({ id: `void-${stairVoid.stairId}-${i}`, points: [a.x, a.y, b.x, b.y], offset: 0 })
      }
    }
    result.push({ id: `void-${stairVoid.stairId}`, x: centre.x, y: centre.y, lines, bounds: around(flat) })
  }

  // Escaliers : contremarches, hauteur, giron (escalier complet, avec un niveau au-dessus).
  const stairById = new Map(measurements.stairs.map((stair) => [stair.id, stair]))
  for (const stair of visible) {
    if (stair.type !== 'stair') continue
    const measure = stairById.get(stair.id)
    const footprint = flattenPoints(stairFootprint(stair))
    const centre = polygonCentroid(footprint)
    if (!measure || !centre || measure.risers === null || measure.riserHeight === null) continue
    const lines = [labels.risers(measure.risers, Math.round(measure.riserHeight))]
    if (measure.treadDepth !== null) lines.push(labels.tread(Math.round(measure.treadDepth)))
    result.push({ id: `stair-${stair.id}`, x: centre.x, y: centre.y, lines, bounds: around(footprint) })
  }

  return { dimensions, labels: result }
}
