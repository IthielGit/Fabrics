import { exportFileName, sanitizeFileName, type ExportFileType } from '../../features/export/fileName'
import type { DxfScope } from '../../features/export/dxfFiles'
import { planExportExtent } from '../../features/export/bounds'
import { imageExportSize, pdfRasterSize } from '../../features/export/limits'
import { cartoucheFields } from '../../features/export/cartouche'
import { buildDesignPdf, buildPlanPdf } from '../../features/export/pdf'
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
import { planOverlay, regionWithOverlay } from '../../features/dimensioning/planOverlay'
import { EXECUTION_LABELS } from '../../i18n/dimensioningLabels'
import { formatArea } from '../../features/units/format'
import { fr } from '../../i18n/fr'
import { dataUrlToBlob } from '../../lib/dataUrl'
import { downloadBlob } from '../../lib/download'
import { selectActiveElements, useEditorStore } from '../../stores/editorStore'
import type { Project } from '../../types/document'
import { captureRegion } from './exportStage'
import { exportMetres, MetresCoverageError, type MetresExportOptions } from './exportMetres'
import { blockingSurfaceWarnings } from '../../features/measurements/warnings'

/** Hauteur des textes des cotes automatiques à l'écran (mm), pour estimer leur place. */
const AUTO_DIMENSION_FONT_MM = 180
/** Marge autour des cotes automatiques dans la zone exportée (mm). */
const AUTO_DIMENSION_MARGIN_MM = 300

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
}

/**
 * DXF du plan (M11), en mm : le niveau affiché (`.dxf`) ou un fichier par niveau réunis dans un
 * `.zip`. Refusé comme les autres exports du plan si une pièce laisse un manque ou déborde (D55).
 */
async function exportDxf(project: Project, options: ExportOptions): Promise<void> {
  const { document: doc } = project
  const { activeLevelId, dimensioningMode } = useEditorStore.getState()
  const scopeLevelId = options.dxfScope === 'level' ? activeLevelId : null
  if (blockingSurfaceWarnings(doc, scopeLevelId).length > 0) throw new MetresCoverageError()
  // Chargé à la demande : le code du DXF (et du zip) n'alourdit pas l'ouverture de l'application.
  const { buildDxfFiles, dxfFontMm, packDxfFiles } = await import('../../features/export/dxfFiles')
  const baseName = sanitizeFileName(options.fileName.replace(/\.(dxf|zip)$/i, ''), fr.export.planFallbackName)
  const files = buildDxfFiles(doc, baseName, options.dxfScope, activeLevelId, {
    mode: dimensioningMode,
    labels: EXECUTION_LABELS,
    fontMm: dxfFontMm(doc.plan?.scale),
  })
  const packed = packDxfFiles(files, exportFileName(baseName, 'zip', fr.export.planFallbackName))
  if (!packed) throw new Error(fr.export.planEmpty)
  downloadBlob(packed.blob, packed.name)
}

/**
 * IFC4 du plan (M22) : tous les niveaux dans un seul fichier, écrit par l'exportateur de Pascal avec
 * les ajouts de Fabrics (`features/ifc/exportIfc.ts`). Depuis la vue 3D de l'éditeur quand elle est
 * montée (toitures, escaliers et mobilier avec leur forme) ; sinon depuis la scène seule, et les objets
 * sans forme sont signalés. Refusé comme les autres exports du plan si une pièce laisse un manque ou
 * déborde (D55). Rend les remarques à montrer (vide si tout est complet).
 */
export async function exportIfcFile(project: Project, options: Pick<ExportOptions, 'fileName'>): Promise<string[]> {
  const { document: doc } = project
  if (blockingSurfaceWarnings(doc, null).length > 0) throw new MetresCoverageError()
  if (!project.scene) throw new Error(fr.export.planEmpty)
  const fileName = exportFileName(options.fileName, 'ifc', fr.export.planFallbackName)
  const { useEditor } = await import('@pascal-app/editor')
  const modelExport = useEditor.getState().modelExport
  if (modelExport) {
    const artifact = await modelExport('ifc', { projectName: project.name, download: false })
    if (!artifact) throw new Error(fr.export.planEmpty)
    downloadBlob(artifact.blob, fileName)
    return [...(artifact.warnings ?? [])]
  }
  const { buildFabricsIfc, ifcExportNotes } = await import('../../features/ifc/exportIfc')
  const { ifc, summary, additions } = buildFabricsIfc(project.scene, {
    projectName: project.name,
    labels: { levelSlab: fr.export.ifc.levelSlab },
  })
  downloadBlob(new Blob([ifc], { type: 'application/x-step' }), fileName)
  return ifcExportNotes(summary, summary.skipped, additions, fr.export.ifc)
}

/**
 * Exporte le projet ouvert et fait télécharger le fichier. Lance une erreur si l'export est
 * impossible (plan vide, plan qui ne tient pas sur la feuille, image refusée par le navigateur).
 */
export async function exportProject(project: Project, options: ExportOptions): Promise<void> {
  const { document: doc } = project
  const isPlan = project.kind === 'plan'
  const fallback = isPlan ? fr.export.planFallbackName : fr.export.designFallbackName
  const fileName = exportFileName(options.fileName, options.type, fallback)

  // Un plan s'exporte niveau par niveau (celui qui est affiché) ; le CSV couvre tout le bâtiment.
  const shownElements = isPlan ? selectActiveElements(useEditorStore.getState()) : doc.elements

  if (options.type === 'csv') {
    await exportMetres(project, {
      ...options.metres,
      activeLevelId: useEditorStore.getState().activeLevelId,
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
  if (isPlan && blockingSurfaceWarnings(doc, useEditorStore.getState().activeLevelId).length > 0) {
    throw new MetresCoverageError()
  }

  // Zone exportée : la page d'un Visuel, l'emprise du contenu d'un plan (cotes automatiques comprises).
  const { dimensioningMode, activeLevelId } = useEditorStore.getState()
  const extent = isPlan
    ? planExportExtent(shownElements)
    : { x: 0, y: 0, width: doc.page.width, height: doc.page.height }
  if (!extent) throw new Error(fr.export.planEmpty)
  const region =
    isPlan && activeLevelId !== null
      ? regionWithOverlay(
          extent,
          planOverlay(doc, activeLevelId, dimensioningMode, EXECUTION_LABELS, AUTO_DIMENSION_FONT_MM),
          AUTO_DIMENSION_MARGIN_MM,
        )
      : extent
  const background = doc.page.background

  if (options.type === 'png' || options.type === 'jpg') {
    const size = imageExportSize(region.width, region.height, doc.unit, options.multiplier)
    const dataUrl = await captureRegion(
      {
        region,
        widthPx: size.width,
        heightPx: size.height,
        mimeType: options.type === 'png' ? 'image/png' : 'image/jpeg',
        quality: 0.92,
        background,
      },
      isPlan,
    )
    downloadBlob(dataUrlToBlob(dataUrl), fileName)
    return
  }

  // PDF
  const sheet = sheetSize(options.sheet, options.orientation)
  if (!isPlan) {
    const placement = designPdfPlacement(
      doc.page.width,
      doc.page.height,
      options.sheet,
      options.orientation,
    )
    const { size } = pdfRasterSize(placement.width, placement.height)
    const dataUrl = await captureRegion(
      { region, widthPx: size.width, heightPx: size.height, mimeType: 'image/png', background },
      false,
    )
    downloadBlob(await buildDesignPdf(dataUrl, sheet, placement, project.name), fileName)
    return
  }

  const placement = planPdfPlacement(region, sheet, options.scale)
  if (!placement.fits) throw new Error(fr.export.failed)
  const { size } = pdfRasterSize(placement.rect.width, placement.rect.height)
  const dataUrl = await captureRegion(
    { region, widthPx: size.width, heightPx: size.height, mimeType: 'image/png', background },
    true,
  )
  const measurements = computeMeasurements(shownElements)
  const levelName = doc.levels?.find((l) => l.id === useEditorStore.getState().activeLevelId)?.name
  const areaText =
    measurements.rooms.length > 0
      ? fr.export.cartouche.area(formatArea(measurements.totals.roomArea))
      : undefined
  const blob = await buildPlanPdf(dataUrl, sheet, placement.rect, placement.scale, {
    projectName: project.name,
    subtitle: [levelName, areaText].filter(Boolean).join(' · ') || undefined,
    fields: cartoucheFields(
      {
        exactScale: placement.exact,
        denominator: Math.round(placement.scale),
        date: formatDate(new Date()),
        format: options.sheet,
      },
      fr.export.cartouche,
    ),
    scaleBarUnit: fr.export.cartouche.scaleBarUnit,
    northAngle: doc.plan?.northAngle ?? 0,
    northLabel: fr.viewer3d.cardinal.north,
    // Note sur les baies : imprimée sur tout document d'exécution (D39).
    note: dimensioningMode === 'execution' ? fr.dimensioning.baysNote : undefined,
  })
  downloadBlob(blob, fileName)
}
