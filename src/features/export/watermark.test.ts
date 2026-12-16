import { describe, expect, it } from 'vitest'
import { buildDesignPdf, buildDrawingPdf } from './pdf'
import { buildMetresPdf } from './metresPdf'
import { planPdfPlacement, sheetSize } from './pdfLayout'
import { pdfContentStreams } from './pdfText'
import {
  checkWatermarkFile,
  clampWatermarkOpacity,
  watermarkPixelSize,
  newWatermark,
  printableWatermark,
  watermarkOf,
  watermarkRect,
} from './watermark'
import type { Drawing } from '../building/views/drawing'
import type { MetresTable } from '../measurements/tables'

// PNG de 1 × 1 pixel.
const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

/** Le PDF en clair : objets et flux décompressés (les commandes des pages sont compressées). */
async function textOf(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return [new TextDecoder('latin1').decode(bytes), ...pdfContentStreams(bytes)].join('\n')
}

/** Nombre d'images intégrées (le masque de transparence d'une image PNG n'est pas compté). */
const imageCount = (text: string) => (text.match(/\/SMask \d+ 0 R/g) ?? []).length
/** Nombre de passages en transparence dans les pages. */
const gsUses = (text: string) => (text.match(/\/GS\d+ gs/g) ?? []).length

describe('Filigrane : placement', () => {
  const a4 = sheetSize('a4', 'portrait') // 210 × 297 mm

  it('centre un logo large dans 45 % de la largeur, proportions gardées', () => {
    const rect = watermarkRect(a4, { width: 400, height: 200 }, 'medium')
    expect(rect.width).toBeCloseTo(94.5)
    expect(rect.height).toBeCloseTo(47.25)
    expect(rect.x + rect.width / 2).toBeCloseTo(105)
    expect(rect.y + rect.height / 2).toBeCloseTo(148.5)
  })

  it('borne un logo haut par la hauteur de la feuille', () => {
    const landscape = sheetSize('a4', 'landscape') // 297 × 210
    const rect = watermarkRect(landscape, { width: 100, height: 400 }, 'large')
    expect(rect.height).toBeCloseTo(126)
    expect(rect.width).toBeCloseTo(31.5)
  })

  it('suit les trois tailles', () => {
    const widths = (['small', 'medium', 'large'] as const).map((size) => watermarkRect(a4, { width: 1, height: 1 }, size).width)
    expect(widths.map((w) => Math.round(w * 10) / 10)).toEqual([63, 94.5, 126])
  })

  it("borne l'opacité entre 5 et 30 %", () => {
    expect(clampWatermarkOpacity(0)).toBe(0.05)
    expect(clampWatermarkOpacity(0.9)).toBe(0.3)
    expect(clampWatermarkOpacity(0.123)).toBe(0.12)
    expect(clampWatermarkOpacity(Number.NaN)).toBe(0.1)
  })

  it('réduit le logo à 1 000 pixels au plus, sans jamais l’agrandir', () => {
    expect(watermarkPixelSize(4000, 2000)).toEqual({ width: 1000, height: 500 })
    expect(watermarkPixelSize(300, 1200)).toEqual({ width: 250, height: 1000 })
    expect(watermarkPixelSize(200, 100)).toEqual({ width: 200, height: 100 })
    expect(watermarkPixelSize(0, 0)).toEqual({ width: 1000, height: 1000 })
  })

  it('accepte les logos PNG, JPG et SVG, refuse le reste', () => {
    expect(checkWatermarkFile({ type: 'image/svg+xml', size: 2000 })).toBe('ok')
    expect(checkWatermarkFile({ type: 'image/png', size: 2000 })).toBe('ok')
    expect(checkWatermarkFile({ type: 'application/pdf', size: 2000 })).toBe('unsupported')
    expect(checkWatermarkFile({ type: 'image/png', size: 50 * 1024 * 1024 })).toBe('too-large')
  })

  it("n'imprime qu'un filigrane activé avec une image", () => {
    expect(printableWatermark(undefined)).toBeNull()
    expect(printableWatermark({ ...newWatermark(PIXEL), enabled: false })).toBeNull()
    expect(printableWatermark({ ...newWatermark(''), enabled: true })).toBeNull()
    expect(printableWatermark(newWatermark(PIXEL))?.opacity).toBe(0.1)
  })

  it('lit le réglage du plan pour un Plan, du document pour un Visuel', () => {
    const mark = newWatermark(PIXEL)
    expect(watermarkOf({ watermark: mark })).toBe(mark)
    expect(watermarkOf({ plan: { watermark: mark } as never, watermark: undefined })).toBe(mark)
    expect(watermarkOf({ plan: {} as never, watermark: mark })).toBeUndefined()
  })
})

describe('Filigrane : PDF', () => {
  const drawing: Drawing = {
    width: 4000,
    height: 3000,
    polygons: [],
    lines: [{ x1: 0, y1: 0, x2: 4000, y2: 3000 }],
    texts: [],
  }

  it('ne change rien sans filigrane ou désactivé', async () => {
    const sheet = sheetSize('a4', 'portrait')
    const rect = { x: 10, y: 50, width: 190, height: 190 }
    const without = await textOf(await buildDesignPdf(PIXEL, sheet, rect, 'Test'))
    const disabled = await textOf(await buildDesignPdf(PIXEL, sheet, rect, 'Test', { ...newWatermark(PIXEL), enabled: false }))
    expect(imageCount(without)).toBe(1)
    expect(imageCount(disabled)).toBe(1)
    expect(gsUses(without)).toBe(0)
  })

  it('ajoute le logo en transparence sur un PDF de Visuel', async () => {
    const sheet = sheetSize('a4', 'portrait')
    const text = await textOf(
      await buildDesignPdf(PIXEL, sheet, { x: 10, y: 50, width: 190, height: 190 }, 'Test', {
        ...newWatermark(PIXEL),
        opacity: 0.2,
      }),
    )
    expect(gsUses(text)).toBe(1)
    expect(text).toMatch(/\/ca 0\.2/)
  })

  it('pose le logo sur un PDF de vue', async () => {
    const sheet = sheetSize('a3', 'landscape')
    const placement = planPdfPlacement(drawing, sheet, 50)
    const text = await textOf(
      await buildDrawingPdf(drawing, sheet, placement.rect, 50, { projectName: 'Maison', fields: [], watermark: newWatermark(PIXEL) }),
    )
    expect(imageCount(text)).toBe(1)
    expect(gsUses(text)).toBe(1)
  })

  it('pose le logo sur chaque page des métrés, une seule image intégrée', async () => {
    const table: MetresTable = {
      id: 't',
      title: 'Pièces',
      columns: [
        { header: 'Nom', align: 'left' },
        { header: 'Surface (m²)', align: 'right' },
      ],
      rows: Array.from({ length: 120 }, (_, i) => [`Pièce ${i + 1}`, '12,00']),
    }
    const text = await textOf(
      await buildMetresPdf([table], sheetSize('a4', 'portrait'), {
        title: 'Métrés',
        units: 'cm',
        note: '',
        continued: 'suite',
        cartouche: { projectName: 'Maison', subtitle: '', dateLabel: 'Date', date: '16/12/2026', sheetLabel: 'Feuille', sheet: 'A4', pageLabel: 'Page' },
        watermark: newWatermark(PIXEL),
      }),
    )
    const pages = (text.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length
    expect(pages).toBeGreaterThan(1)
    expect(gsUses(text)).toBe(pages)
    expect(imageCount(text)).toBe(1)
  })
})
