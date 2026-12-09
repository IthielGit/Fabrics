import type { Drawing } from '../../features/building/views/drawing'
import { IMAGE_DRAWING_SCALE } from '../../features/export/limits'
import { drawingToSvg } from '../../features/export/svg'
import { t } from '../../i18n/t'
import { viewsTexts } from '../../i18n/labels'

export interface DrawingRaster {
  /** Taille exacte de l'image, en pixels. */
  widthPx: number
  heightPx: number
  mimeType: 'image/png' | 'image/jpeg'
  /** Qualité JPEG, entre 0 et 1. */
  quality?: number
  /** Fond de l'image (le JPG n'a pas de transparence). */
  background: string
}

/**
 * Image d'un dessin de plan (M24 bis, U6) : le dessin vectoriel de l'écran Vues, écrit en SVG puis
 * peint dans un canvas à la taille demandée. Remplace la photo de l'ancien éditeur Konva des plans.
 */
export async function rasterizeDrawing(drawing: Drawing, request: DrawingRaster): Promise<Blob> {
  const svg = drawingToSvg(drawing, {
    scale: IMAGE_DRAWING_SCALE,
    title: '',
    layerNames: { ...viewsTexts.visibility.keys, base: t('views.svgBaseLayer') },
  })
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = request.widthPx
    canvas.height = request.heightPx
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas indisponible')
    context.fillStyle = request.background
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, request.mimeType, request.quality))
    if (!blob) throw new Error('Image refusée par le navigateur')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}
