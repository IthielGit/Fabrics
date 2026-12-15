import type { CanvasElement, RoomAreaMode, RoomElement, WallElement } from '../../types/document'
import { polygonCentroid, signedArea, toPoints } from '../geometry/polygon'
import { wallOutlines } from '../scene/wallOutlines'
import type { RoomMeasure } from '../measurements/measurements'
import { roomDimensionsText } from '../measurements/clientView'
import { DEFAULT_ROOM_AREA_MODE, roomAreaIn, roomAreas } from '../measurements/roomArea'
import { formatAreaShort } from '../units/format'
import { openingLabels, type OpeningLabelTexts } from './openingLabels'
import type { AutoAnnotations, AutoDimension, AutoLabel } from './types'

/**
 * Cotes **Client** d'un niveau (M10 ter lot B) : peu de cotes, sans vocabulaire technique.
 * - Dimensions extérieures totales du bâtiment : une cote par côté du rectangle qui englobe les
 *   faces extérieures des murs.
 * - Dans chaque pièce : son nom, ses dimensions (`4000 × 3000` pour une pièce rectangulaire ; pour
 *   une autre forme, une cote le long de chaque côté, à l'intérieur) et sa surface au sol.
 * - Chaque ouverture : `PP: 90 x 210`, `120 x 100`, `All. 110`, comme en Technique (demande du
 *   2026-12-13), quand les textes sont fournis.
 *
 * Les dimensions d'une pièce sont celles de son contour tel qu'il est dessiné (décision A du
 * 2026-11-12) ; la surface vient des métrés (`RoomMeasure.netArea`, trémie déduite) : cotes et
 * métrés ne peuvent pas se contredire. Les éléments masqués ne sont pas cotés.
 */
export interface ClientDimensionOptions {
  /** Distance entre la face extérieure des murs et la cote totale, en mm. */
  outerGap: number
  /** Distance entre un côté de pièce (forme libre) et sa cote, vers l'intérieur, en mm. */
  roomInset: number
  /** Distance entre la face d'un mur et le repère d'une ouverture, en mm. */
  openingLabelGap: number
  /** Convention de la surface des pièces (M24 ter A1) ; absente : intérieur. */
  areaMode?: RoomAreaMode
}

export const DEFAULT_CLIENT_OPTIONS: ClientDimensionOptions = { outerGap: 800, roomInset: 400, openingLabelGap: 200 }

interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Rectangle qui englobe les faces des murs, ou `null` sans mur. */
export function wallsOuterBox(walls: readonly WallElement[]): Box | null {
  let box: Box | null = null
  for (const outline of wallOutlines(walls).values()) {
    for (const p of outline.sides.flatMap((side) => side.polygon)) {
      if (!box) box = { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y }
      else {
        box.minX = Math.min(box.minX, p.x)
        box.minY = Math.min(box.minY, p.y)
        box.maxX = Math.max(box.maxX, p.x)
        box.maxY = Math.max(box.maxY, p.y)
      }
    }
  }
  return box
}

/** Quatre cotes totales (haut, droite, bas, gauche), à l'extérieur du rectangle. */
export function outerBoxDimensions(box: Box, gap: number, idPrefix: string): AutoDimension[] {
  const { minX, minY, maxX, maxY } = box
  if (maxX - minX <= 0 || maxY - minY <= 0) return []
  // La normale gauche de A → B est (-dy, dx) : un décalage positif va de ce côté.
  return [
    { id: `${idPrefix}-top`, points: [minX, minY, maxX, minY], offset: -gap }, // normale vers le bas
    { id: `${idPrefix}-right`, points: [maxX, minY, maxX, maxY], offset: -gap }, // normale vers la gauche
    { id: `${idPrefix}-bottom`, points: [minX, maxY, maxX, maxY], offset: gap },
    { id: `${idPrefix}-left`, points: [minX, minY, minX, maxY], offset: gap },
  ]
}

/** Une cote par côté du contour, tournée vers l'intérieur de la pièce. */
function roomSideDimensions(room: RoomElement, inset: number): AutoDimension[] {
  const p = room.points
  const n = Math.floor(p.length / 2)
  if (n < 3) return []
  const inward = signedArea(toPoints(p)) >= 0 ? 1 : -1
  const result: AutoDimension[] = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const points: [number, number, number, number] = [p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]]
    if (Math.hypot(points[2] - points[0], points[3] - points[1]) < 1) continue
    result.push({ id: `room-${room.id}-side-${i}`, points, offset: inward * inset })
  }
  return result
}

export function clientDimensions(
  elements: readonly CanvasElement[],
  rooms: readonly RoomMeasure[],
  /** Textes des repères d'ouvertures ; absents : pas de repère. */
  openingTexts?: OpeningLabelTexts,
  options: ClientDimensionOptions = DEFAULT_CLIENT_OPTIONS,
): AutoAnnotations {
  const visible = elements.filter((el) => !el.hidden)
  const walls = visible.filter((el): el is WallElement => el.type === 'wall')
  const dimensions: AutoDimension[] = []
  const labels: AutoLabel[] = []

  const box = wallsOuterBox(walls)
  if (box) dimensions.push(...outerBoxDimensions(box, options.outerGap, 'outer'))

  const measureById = new Map(rooms.map((room) => [room.id, room]))
  for (const room of visible) {
    if (room.type !== 'room') continue
    const measure = measureById.get(room.id)
    const centre = polygonCentroid(room.points)
    if (!measure || !centre) continue
    const lines = [room.name]
    if (measure.dimensions) lines.push(roomDimensionsText(measure.dimensions))
    else dimensions.push(...roomSideDimensions(room, options.roomInset))
    lines.push(formatAreaShort(roomAreaIn(roomAreas(measure, room), options.areaMode ?? DEFAULT_ROOM_AREA_MODE)))
    const xs = room.points.filter((_, i) => i % 2 === 0)
    const ys = room.points.filter((_, i) => i % 2 === 1)
    const bounds = { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
    // M24 ter C4 : l'étiquette déplacée à la main dans l'éditeur l'est aussi sur la planche.
    const [dx, dy] = room.labelOffset ?? [0, 0]
    labels.push({ id: `room-${room.id}`, x: centre.x + dx, y: centre.y + dy, lines, bounds })
  }
  if (openingTexts) labels.push(...openingLabels(visible, openingTexts, options.openingLabelGap, box))
  return { dimensions, labels }
}
