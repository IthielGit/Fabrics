import type { PlanOverlay } from '../building/views/drawing'
import type { FabricsDocument } from '../../types/document'
import { annotationGraphics } from './annotationGraphics'
import { axisGraphics } from './axes'
import type { ExecutionLabels } from './executionDimensions'
import { levelAnnotations } from './levelAnnotations'
import { planDecorations } from './planDecorations'
import { mergeOverlays } from './planMarks'
import type { DimensioningMode } from './types'

/** Étiquettes à dessiner avec les cotes (voir `planOverlay`). */
export type LabelSet = 'all' | 'marks' | 'none'

/** En Client, les textes sont plus grands (document destiné au client, peu de cotes). */
export const CLIENT_TEXT_FACTOR = 1.3

/**
 * Cotes automatiques d'un niveau prêtes à dessiner sur la planche, plus la flèche du nord et le
 * repère de niveau quand le plan les demande ; `null` pour « Aucune » sans annotation.
 */
export function planOverlay(
  document: Pick<FabricsDocument, 'elements' | 'levels' | 'plan'>,
  levelId: string,
  mode: DimensioningMode,
  labels: ExecutionLabels,
  fontMm: number,
  /**
   * Étiquettes dessinées : `all` ; `marks`, tout sauf les noms de pièces (éditeur du plan, qui a ses
   * pastilles) ; `none`, cotes seules (plan de plafond, qui a ses propres étiquettes).
   */
  labelSet: LabelSet = 'all',
): PlanOverlay | null {
  // Flèche du nord et repère de niveau (option du plan), quel que soit le réglage « Cotation ».
  const marks = planDecorations(document, levelId, labels, fontMm)
  if (mode === 'none') return marks
  const all = levelAnnotations(document, levelId, mode, labels)
  const annotations =
    labelSet === 'all'
      ? all
      : { ...all, labels: labelSet === 'none' ? [] : all.labels.filter((label) => !label.id.startsWith('room-')) }
  return mergeOverlays(
    annotationGraphics(annotations, mode === 'client' ? fontMm * CLIENT_TEXT_FACTOR : fontMm),
    marks,
  )
}

/**
 * Annotations d'un plan de niveau sur une feuille de l'écran Vues (planche, plan de niveau) : celles de
 * `planOverlay` plus les axes du quadrillage porteur (M20 20.2). L'éditeur, l'export d'image et le DXF
 * dessinent déjà les axes eux-mêmes : ils gardent `planOverlay`.
 */
export function sheetPlanOverlay(
  document: Pick<FabricsDocument, 'elements' | 'levels' | 'plan'>,
  levelId: string,
  mode: DimensioningMode,
  labels: ExecutionLabels,
  fontMm: number,
  labelSet: LabelSet = 'all',
): PlanOverlay | null {
  return mergeOverlays(planOverlay(document, levelId, mode, labels, fontMm, labelSet), axisGraphics(document.elements, levelId, fontMm))
}

interface Region {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Agrandit la zone exportée d'un plan pour que les cotes automatiques (à l'extérieur des murs) ne
 * soient pas coupées. `margin` : marge ajoutée autour des cotes, en mm.
 */
export function regionWithOverlay(region: Region, overlay: PlanOverlay | null, margin: number): Region {
  if (!overlay || (overlay.lines.length === 0 && overlay.texts.length === 0)) return region
  let minX = region.x
  let minY = region.y
  let maxX = region.x + region.width
  let maxY = region.y + region.height
  for (const l of overlay.lines) {
    minX = Math.min(minX, l.x1 - margin, l.x2 - margin)
    maxX = Math.max(maxX, l.x1 + margin, l.x2 + margin)
    minY = Math.min(minY, l.y1 - margin, l.y2 - margin)
    maxY = Math.max(maxY, l.y1 + margin, l.y2 + margin)
  }
  for (const t of overlay.texts) {
    const reach = t.size + margin
    minX = Math.min(minX, t.x - reach)
    maxX = Math.max(maxX, t.x + reach)
    minY = Math.min(minY, t.y - reach)
    maxY = Math.max(maxY, t.y + reach)
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
