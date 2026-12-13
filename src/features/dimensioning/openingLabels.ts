import type { CanvasElement, WallElement } from '../../types/document'
import type { Point } from '../geometry/viewport'
import type { AutoLabel } from './types'

/** Textes des repères d'ouvertures (sous-ensemble de `ExecutionLabels`). */
export interface OpeningLabelTexts {
  /** Porte ou baie : « PP: 90 x 210 ». */
  door: (width: number, height: number) => string
  /** Fenêtre : « 120 x 100 ». */
  window: (width: number, height: number) => string
  /** « All. 110 ». */
  sill: (mm: number) => string
}

/** Centre d'une ouverture sur l'axe de son mur, sens et normale du mur (vecteurs unitaires). */
export function openingFrame(
  opening: { segmentIndex: number; offset: number },
  wall: WallElement,
): { centre: Point; direction: Point; normal: Point } | null {
  const i = opening.segmentIndex * 2
  const [ax, ay, bx, by] = wall.points.slice(i, i + 4)
  if (bx === undefined || by === undefined) return null
  const length = Math.hypot(bx - ax, by - ay)
  if (length === 0) return null
  const dx = (bx - ax) / length
  const dy = (by - ay) / length
  return { centre: { x: ax + dx * opening.offset, y: ay + dy * opening.offset }, direction: { x: dx, y: dy }, normal: { x: -dy, y: dx } }
}

/** Angle d'un texte posé le long d'une direction, toujours lisible : de -90 inclus à 90 exclu (comme les cotes). */
export function readableAngle(direction: Point): number {
  let angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI
  if (angle >= 90 - 1e-9) angle -= 180
  else if (angle < -90 - 1e-9) angle += 180
  return Math.abs(angle) < 1e-9 ? 0 : angle
}

/**
 * Repères des ouvertures d'un niveau, en Client comme en Technique (demande de l'utilisateur du
 * 2026-12-13, au format de sa référence, D20-9) : porte `PP: 90 x 210`, fenêtre `120 x 100` et allège
 * `All. 110`, en dimensions brutes de maçonnerie (D39). Le texte est écrit le long du mur, du côté
 * extérieur du bâtiment, et passe de l'autre côté du mur si la place est prise.
 */
export function openingLabels(
  visible: readonly CanvasElement[],
  texts: OpeningLabelTexts,
  /** Distance entre la face du mur et le texte, en mm. */
  gap: number,
  /** Emprise des murs du niveau (`wallsOuterBox`) : son centre donne le côté extérieur. */
  box: { minX: number; minY: number; maxX: number; maxY: number } | null,
): AutoLabel[] {
  const walls = visible.filter((el): el is WallElement => el.type === 'wall')
  const middle = box ? { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 } : { x: 0, y: 0 }
  const wallById = new Map(walls.map((wall) => [wall.id, wall]))
  const result: AutoLabel[] = []
  for (const opening of visible) {
    if (opening.type !== 'opening') continue
    const wall = wallById.get(opening.wallId)
    const frame = wall && openingFrame(opening, wall)
    if (!wall || !frame) continue
    const { centre, direction, normal } = frame
    const outward = (centre.x - middle.x) * normal.x + (centre.y - middle.y) * normal.y >= 0 ? 1 : -1
    const distance = wall.thickness / 2 + gap
    const width = Math.round(opening.width)
    const height = Math.round(opening.height)
    const lines = [opening.kind === 'window' ? texts.window(width, height) : texts.door(width, height)]
    if (opening.sillHeight > 0) lines.push(texts.sill(Math.round(opening.sillHeight)))
    const angle = readableAngle(direction)
    result.push({
      id: `opening-${opening.id}`,
      x: centre.x + normal.x * distance * outward,
      y: centre.y + normal.y * distance * outward,
      lines,
      ...(angle !== 0 ? { angle } : {}),
      alternatives: [{ x: centre.x - normal.x * distance * outward, y: centre.y - normal.y * distance * outward }],
    })
  }
  return result
}
