import type { FabricsDocument, WatermarkSettings } from '../../types/document'
import { MAX_IMAGE_BYTES } from '../documents/images'
import type { Pdf } from './pdf'
import type { Rect, SheetSize } from './pdfLayout'

/**
 * Filigrane (logo) des PDF (M24 sexies) : seul propriétaire du placement et du dessin du logo, pour les
 * quatre sortes de PDF (Visuel, plan et vues, métrés, DQE).
 */

export type WatermarkSize = WatermarkSettings['size']

/** Part de la feuille occupée par le logo (largeur et hauteur au plus). */
export const WATERMARK_SIZES: Readonly<Record<WatermarkSize, number>> = { small: 0.3, medium: 0.45, large: 0.6 }
export const WATERMARK_SIZE_CHOICES: readonly WatermarkSize[] = ['small', 'medium', 'large']

export const WATERMARK_OPACITY = { min: 0.05, max: 0.3, default: 0.1 } as const

/** Côté le plus long de l'image enregistrée, en pixels : le projet reste léger. */
export const WATERMARK_MAX_PIXELS = 1000

/** Types d'image acceptés pour un logo (le SVG est converti en PNG). */
export const WATERMARK_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'] as const

/** Vérifie le type d'un logo choisi (taille limitée comme les images importées). */
export function checkWatermarkFile(file: { type: string; size: number }): 'ok' | 'unsupported' | 'too-large' {
  if (!(WATERMARK_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'unsupported'
  return file.size > MAX_IMAGE_BYTES ? 'too-large' : 'ok'
}

/** Taille enregistrée d'un logo : son côté le plus long ramené à `max` pixels, jamais agrandi. */
export function watermarkPixelSize(width: number, height: number, max = WATERMARK_MAX_PIXELS): { width: number; height: number } {
  if (!(width > 0 && height > 0)) return { width: max, height: max }
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Réglages d'un logo tout juste choisi. */
export function newWatermark(image: string): WatermarkSettings {
  return { image, enabled: true, size: 'medium', opacity: WATERMARK_OPACITY.default }
}

/** Opacité ramenée entre 5 et 30 %, au pas de 1 %. */
export function clampWatermarkOpacity(opacity: number): number {
  if (!Number.isFinite(opacity)) return WATERMARK_OPACITY.default
  const bounded = Math.min(WATERMARK_OPACITY.max, Math.max(WATERMARK_OPACITY.min, opacity))
  return Math.round(bounded * 100) / 100
}

/** Filigrane du projet : `plan.watermark` pour un Plan, `watermark` pour un Visuel. */
export function watermarkOf(document: Pick<FabricsDocument, 'plan' | 'watermark'> | undefined): WatermarkSettings | undefined {
  return document?.plan ? document.plan.watermark : document?.watermark
}

/** Le filigrane à imprimer, ou `null` (désactivé, sans image). */
export function printableWatermark(settings: WatermarkSettings | null | undefined): WatermarkSettings | null {
  return settings?.enabled && settings.image ? settings : null
}

/** Filigrane à imprimer sur les PDF de ce projet, ou `null`. */
export function projectWatermark(document: Pick<FabricsDocument, 'plan' | 'watermark'> | undefined): WatermarkSettings | null {
  return printableWatermark(watermarkOf(document))
}

/**
 * Emplacement du logo sur la feuille (mm) : centré, proportions gardées, dans la part `size` de la
 * largeur et de la hauteur de la feuille.
 */
export function watermarkRect(sheet: SheetSize, image: { width: number; height: number }, size: WatermarkSize): Rect {
  const part = WATERMARK_SIZES[size] ?? WATERMARK_SIZES.medium
  const ratio = image.width > 0 && image.height > 0 ? image.width / image.height : 1
  let width = sheet.width * part
  let height = width / ratio
  if (height > sheet.height * part) {
    height = sheet.height * part
    width = height * ratio
  }
  return { x: (sheet.width - width) / 2, y: (sheet.height - height) / 2, width, height }
}

/**
 * Pose le logo sur chaque page du PDF, par-dessus le contenu et en transparence (jsPDF n'a que
 * l'opacité : posé dessous, le logo serait caché par les fonds blancs des pièces et des textes).
 * L'image n'est intégrée qu'une fois, quel que soit le nombre de pages. Sans filigrane : rien.
 */
export function drawWatermark(pdf: Pdf, sheet: SheetSize, settings: WatermarkSettings | null | undefined): void {
  const watermark = printableWatermark(settings)
  if (!watermark) return
  const properties = pdf.getImageProperties(watermark.image)
  const rect = watermarkRect(sheet, properties, watermark.size)
  // `GState` s'appelle sans `new` (typage de jsPDF) : il se construit lui-même.
  const state = pdf.GState({ opacity: clampWatermarkOpacity(watermark.opacity) })
  const current = pdf.getCurrentPageInfo().pageNumber
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page)
    pdf.saveGraphicsState()
    pdf.setGState(state)
    pdf.addImage(watermark.image, 'PNG', rect.x, rect.y, rect.width, rect.height, 'fabrics-watermark', 'FAST')
    pdf.restoreGraphicsState()
  }
  pdf.setPage(current)
}
