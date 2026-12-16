import { exportFileName, sanitizeFileName, type ExportFileType } from '../../features/export/fileName'
import type { DxfScope } from '../../features/export/dxfFiles'
import { imageExportSize, pdfRasterSize } from '../../features/export/limits'
import { cartoucheFields } from '../../features/export/cartouche'
import { buildDesignPdf, buildDrawingPdf } from '../../features/export/pdf'
import { projectWatermark } from '../../features/export/watermark'
import { formatDate } from '../../lib/date'
import {
  designPdfPlacement,
  planPdfPlacement,
  sheetSize,
  type Orientation,
  type ScaleChoice,
  type SheetFormat,
} from '../../features/export/pdfLayout'
import { computeMeasurements } from '../../features/measurements/measurements'
import { EXECUTION_LABELS } from '../../i18n/labels'
import { formatAreaShort } from '../../features/units/format'
import { t } from '../../i18n/t'
import { exportIfcTexts, exportCartoucheTexts } from '../../i18n/labels'
import { dataUrlToBlob } from '../../lib/dataUrl'
import { downloadBlob } from '../../lib/download'
import { useEditorStore } from '../../stores/editorStore'
import type { CanvasElement, Project } from '../../types/document'
import { captureRegion } from './exportStage'
import { rasterizeDrawing } from './rasterDrawing'
import { PAPER_TEXT_MM, type Drawing } from '../../features/building/views/drawing'
import { exportMetres, MetresCoverageError, type MetresExportOptions } from './exportMetres'
import { blockingSurfaceWarnings } from '../../features/measurements/warnings'
import { getActivePlanLevelId } from '../../editor-host/planLevel'
import { elementsOnLevel } from '../../features/documents/levels'

export interface ExportOptions {
  type: ExportFileType
  /** Nom saisi par l'utilisateur (l'extension est ajoutée si besoin). */
  fileName: string
  /** Multiplicateur de résolution (PNG et JPG). */
  multiplier: number
  /** Réglages du PDF. */
  sheet: SheetFormat
  orientation: Orientation
  scale: ScaleChoice
  /** Réglages de l'export des métrés (type `csv`). */
  metres: Pick<MetresExportOptions, 'format' | 'version' | 'scope' | 'includeFurniture' | 'pdfPerLevel'>
  /** Export DXF : niveau affiché ou tous les niveaux (un fichier par niveau, dans un zip). */
  dxfScope: DxfScope
  /** Avancement (0 à 1) des exports qui le donnent (PDF des métrés), pour la barre de progression. */
  onProgress?: (fraction: number) => void
  /**
   * Plan (M24 bis, U6) : dessin du niveau affiché avec sa cotation, celui de l'écran Vues, pour une
   * hauteur de texte donnée (automatique sans valeur). Sert aux exports PNG, JPG et PDF.
   */
  planDrawing?: (fontMm?: number) => Drawing | null
  /** Indice de révision imprimé dans le cartouche du PDF d'un plan (M24 ter, C3). */
  revision?: string
}

/**
 * DXF du plan (M11), en mm : le niveau affiché (`.dxf`) ou un fichier par niveau réunis dans un
 * `.zip`. Refusé comme les autres exports du plan si une pièce laisse un manque ou déborde (D55).
 */
async function exportDxf(project: Project, options: ExportOptions): Promise<void> {
  const { document: doc } = project
  const { dimensioningMode } = useEditorStore.getState()
  const activeLevelId = getActivePlanLevelId()
  const scopeLevelId = options.dxfScope === 'level' ? activeLevelId : null
  if (blockingSurfaceWarnings(doc, scopeLevelId).length > 0) throw new MetresCoverageError()
  // Chargé à la demande : le code du DXF (et du zip) n'alourdit pas l'ouverture de l'application.
  const { buildDxfFiles, dxfFontMm, packDxfFiles } = await import('../../features/export/dxfFiles')
  const baseName = sanitizeFileName(options.fileName.replace(/\.(dxf|zip)$/i, ''), t('export.planFallbackName'))
  const files = buildDxfFiles(doc, baseName, options.dxfScope, activeLevelId, {
    mode: dimensioningMode,
    labels: EXECUTION_LABELS,
    fontMm: dxfFontMm(doc.plan?.scale),
  })
  const packed = packDxfFiles(files, exportFileName(baseName, 'zip', t('export.planFallbackName')))
  if (!packed) throw new Error(t('export.planEmpty'))
  downloadBlob(packed.blob, packed.name)
}

/**
 * IFC4 du plan (M22) : tous les niveaux dans un seul fichier, écrit par l'exportateur de Fabrics avec
 * les ajouts de Fabrics (`features/ifc/exportIfc.ts`). Depuis la vue 3D de l'éditeur quand elle est
 * montée (toitures, escaliers et mobilier avec leur forme) ; sinon depuis la scène seule, et les objets
 * sans forme sont signalés. Refusé comme les autres exports du plan si une pièce laisse un manque ou
 * déborde (D55). Rend les remarques à montrer (vide si tout est complet).
 */
export async function exportIfcFile(project: Project, options: Pick<ExportOptions, 'fileName'>): Promise<string[]> {
  const { document: doc } = project
  if (blockingSurfaceWarnings(doc, null).length > 0) throw new MetresCoverageError()
  if (!project.scene) throw new Error(t('export.planEmpty'))
  const fileName = exportFileName(options.fileName, 'ifc', t('export.planFallbackName'))
  const { useEditor } = await import('@fabrics/editor')
  const modelExport = useEditor.getState().modelExport
  if (modelExport) {
    const artifact = await modelExport('ifc', { projectName: project.name, download: false })
    if (!artifact) throw new Error(t('export.planEmpty'))
    downloadBlob(artifact.blob, fileName)
    return [...(artifact.warnings ?? [])]
  }
  const { buildFabricsIfc, ifcExportNotes } = await import('../../features/ifc/exportIfc')
  const { ifc, summary, additions } = buildFabricsIfc(project.scene, {
    projectName: project.name,
    labels: { levelSlab: t('export.ifc.levelSlab') },
  })
  downloadBlob(new Blob([ifc], { type: 'application/x-step' }), fileName)
  return ifcExportNotes(summary, summary.skipped, additions, exportIfcTexts)
}

/**
 * Exporte le projet ouvert et fait télécharger le fichier. Lance une erreur si l'export est
 * impossible (plan vide, plan qui ne tient pas sur la feuille, image refusée par le navigateur).
 */
export async function exportProject(project: Project, options: ExportOptions): Promise<void> {
  const { document: doc } = project
  const isPlan = project.kind === 'plan'
  const fallback = isPlan ? t('export.planFallbackName') : t('export.designFallbackName')
  const fileName = exportFileName(options.fileName, options.type, fallback)

  // Un plan s'exporte niveau par niveau (celui qui est affiché) ; le CSV couvre tout le bâtiment.
  const planLevelId = isPlan ? getActivePlanLevelId() : null
  const shownElements = planLevelId ? elementsOnLevel(doc.elements, planLevelId) : doc.elements

  if (options.type === 'csv') {
    await exportMetres(project, {
      ...options.metres,
      activeLevelId: getActivePlanLevelId(),
      fileName: options.fileName,
      sheet: options.sheet,
      orientation: options.orientation,
      onProgress: options.onProgress,
    })
    return
  }

  if (options.type === 'dxf') {
    await exportDxf(project, options)
    return
  }

  if (options.type === 'ifc') {
    await exportIfcFile(project, options)
    return
  }

  // Plan dont une pièce laisse un manque ou déborde des murs : export refusé (D55).
  if (isPlan && blockingSurfaceWarnings(doc, getActivePlanLevelId()).length > 0) {
    throw new MetresCoverageError()
  }

  const background = doc.page.background

  if (isPlan) {
    await exportPlanDrawing(project, options, fileName, shownElements)
    return
  }

  // Zone exportée : la page du Visuel.
  const region = { x: 0, y: 0, width: doc.page.width, height: doc.page.height }

  if (options.type === 'png' || options.type === 'jpg') {
    const size = imageExportSize(region.width, region.height, doc.unit, options.multiplier)
    const dataUrl = await captureRegion({
      region,
      widthPx: size.width,
      heightPx: size.height,
      mimeType: options.type === 'png' ? 'image/png' : 'image/jpeg',
      quality: 0.92,
      background,
    })
    downloadBlob(dataUrlToBlob(dataUrl), fileName)
    return
  }

  // PDF du Visuel : la page posée sur la feuille.
  const sheet = sheetSize(options.sheet, options.orientation)
  const placement = designPdfPlacement(doc.page.width, doc.page.height, options.sheet, options.orientation)
  const { size } = pdfRasterSize(placement.width, placement.height)
  const dataUrl = await captureRegion({
    region,
    widthPx: size.width,
    heightPx: size.height,
    mimeType: 'image/png',
    background,
  })
  downloadBlob(await buildDesignPdf(dataUrl, sheet, placement, project.name, projectWatermark(doc)), fileName)
}

/**
 * PNG, JPG ou PDF d'un plan (M24 bis, U6) : le dessin vectoriel du niveau affiché, celui de l'écran Vues
 * (même cotation, mêmes symboles). Le PDF reste vectoriel ; les textes y ont la hauteur imprimée des
 * feuilles quelle que soit l'échelle.
 */
async function exportPlanDrawing(
  project: Project,
  options: ExportOptions,
  fileName: string,
  shownElements: readonly CanvasElement[],
): Promise<void> {
  const { document: doc } = project
  const base = options.planDrawing?.() ?? null
  if (!base) throw new Error(t('export.planEmpty'))
  const background = doc.page.background

  if (options.type === 'png' || options.type === 'jpg') {
    const size = imageExportSize(base.width, base.height, 'mm', options.multiplier)
    const blob = await rasterizeDrawing(base, {
      widthPx: size.width,
      heightPx: size.height,
      mimeType: options.type === 'png' ? 'image/png' : 'image/jpeg',
      quality: 0.92,
      background,
    })
    downloadBlob(blob, fileName)
    return
  }

  const sheet = sheetSize(options.sheet, options.orientation)
  const nominal = planPdfPlacement(base, sheet, options.scale).scale
  const drawing = options.planDrawing?.(PAPER_TEXT_MM * nominal) ?? base
  const placement = planPdfPlacement(drawing, sheet, options.scale)
  if (!placement.fits) throw new Error(t('export.failed'))
  const { dimensioningMode } = useEditorStore.getState()
  const activeLevelId = getActivePlanLevelId()
  const measurements = computeMeasurements(shownElements)
  const levelName = doc.levels?.find((l) => l.id === activeLevelId)?.name
  const areaText =
    measurements.rooms.length > 0
      ? t('export.cartouche.area', { area: formatAreaShort(measurements.totals.roomArea) })
      : undefined
  const blob = await buildDrawingPdf(drawing, sheet, placement.rect, placement.scale, {
    projectName: project.name,
    subtitle: [levelName, areaText].filter(Boolean).join(' · ') || undefined,
    fields: cartoucheFields(
      {
        exactScale: placement.exact,
        denominator: Math.round(placement.scale),
        date: formatDate(new Date()),
        format: options.sheet,
        revision: options.revision,
      },
      exportCartoucheTexts,
    ),
    northAngle: doc.plan?.northAngle ?? 0,
    northLabel: t('viewer3d.cardinal.north'),
    // Note sur les baies : imprimée sur tout document d'exécution (D39).
    note: dimensioningMode === 'execution' ? t('dimensioning.baysNote') : undefined,
    watermark: projectWatermark(doc),
  })
  downloadBlob(blob, fileName)
}
