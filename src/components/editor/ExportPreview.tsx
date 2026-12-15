import type { Drawing } from '../../features/building/views/drawing'
import { CARTOUCHE_HEIGHT_MM, PDF_MARGIN_MM, type Rect, type SheetSize } from '../../features/export/pdfLayout'
import { useT } from '../../i18n/useT'
import ViewDrawing from '../views/ViewDrawing'

interface ExportPreviewProps {
  /** Dessin exporté : le plan 2D du niveau affiché. */
  drawing: Drawing
  /** Nom du niveau exporté. */
  levelName: string
  /** PDF : la feuille et l'emplacement du plan dessus (mm). Absent : image seule (PNG, JPG). */
  page?: { sheet: SheetSize; rect: Rect } | null
}

const pct = (value: number, total: number) => `${(value / total) * 100}%`

/**
 * Aperçu de l'export d'un plan (M24 ter, C6) : dit ce qui sera produit (le plan 2D du niveau affiché,
 * jamais la vue 3D) et le montre, posé sur la feuille pour un PDF avec la bande du cartouche.
 */
export default function ExportPreview({ drawing, levelName, page }: ExportPreviewProps) {
  const t = useT()
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-slate-900">{t('export.preview.title', { level: levelName })}</p>
      <p className="text-xs text-slate-500">{t('export.preview.hint')}</p>
      {page ? (
        <div
          className="relative mx-auto w-full max-w-[16rem] overflow-hidden border border-slate-300 bg-white shadow-sm"
          style={{ aspectRatio: `${page.sheet.width} / ${page.sheet.height}` }}
          aria-label={t('export.preview.sheet')}
        >
          <div
            className="absolute"
            style={{
              left: pct(page.rect.x, page.sheet.width),
              top: pct(page.rect.y, page.sheet.height),
              width: pct(page.rect.width, page.sheet.width),
              height: pct(page.rect.height, page.sheet.height),
            }}
          >
            <ViewDrawing drawing={drawing} />
          </div>
          {/* Bande du cartouche, en pied de feuille. */}
          <div
            className="absolute border-t border-slate-400 bg-slate-100"
            style={{
              left: pct(PDF_MARGIN_MM, page.sheet.width),
              right: pct(PDF_MARGIN_MM, page.sheet.width),
              bottom: pct(PDF_MARGIN_MM, page.sheet.height),
              height: pct(CARTOUCHE_HEIGHT_MM, page.sheet.height),
            }}
          />
        </div>
      ) : (
        <div className="mx-auto h-40 w-full max-w-[16rem] rounded border border-slate-300 bg-white p-1">
          <ViewDrawing drawing={drawing} />
        </div>
      )}
    </div>
  )
}
