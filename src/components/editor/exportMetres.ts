import { buildMetresPdf, type PlanThumbnail } from '../../features/export/metresPdf'
import { projectWatermark } from '../../features/export/watermark'
import { exportFileName } from '../../features/export/fileName'
import { sheetSize, type Orientation, type SheetFormat } from '../../features/export/pdfLayout'
import { elementsOfLevel, sortLevels } from '../../features/documents/levels'
import { levelFileNames, packFiles, type NamedFile } from '../../features/export/levelFiles'
import {
  measurementsToCsv,
  measurementsToFlatCsv,
  type CsvLabels,
  type CsvMeta,
  type FurnitureCsvRow,
} from '../../features/measurements/csv'
import {
  computeBuildingMeasurements,
  restrictToLevel,
} from '../../features/measurements/measurements'
import { buildClientTables, clientMetaLabels } from '../../features/measurements/clientView'
import { isBlockingWarning, metresWarnings } from '../../features/measurements/warnings'
import { buildExecutionTables } from '../../features/measurements/executionView'
import { computeQuantities } from '../../features/measurements/quantities/quantitySet'
import { buildQuantityTable } from '../../features/measurements/quantities/quantityTable'
import { quantitySummary, type Quantity } from '../../features/measurements/quantities/status'
import type { MetresTable, MetresVersion } from '../../features/measurements/tables'
import { buildBuildingModel } from '../../features/building/model'
import { levelPlanDrawing } from '../../features/building/views/drawing'
import { t } from '../../i18n/t'
import { measurementsCsvTexts, measurementsQuantitiesTexts, measurementsClientTexts, measurementsExecutionTexts } from '../../i18n/labels'
import { formatDate } from '../../lib/date'
import { downloadBlob } from '../../lib/download'
import type { Project } from '../../types/document'
import { furnitureCsvRows } from '../library/furnitureRows'

export type MetresFormat = 'tables' | 'flat' | 'xlsx' | 'pdf'
export type MetresScope = 'building' | 'level'
export type { MetresVersion }

/** Le niveau demandé n'existe plus (supprimé depuis l'ouverture de la fenêtre) : l'export s'arrête. */
export class MetresLevelMissingError extends Error {
  constructor() {
    super(t('export.metres.levelMissing'))
    this.name = 'MetresLevelMissingError'
  }
}

/** Une pièce laisse un manque ou déborde des murs : l'export est refusé tant que ce n'est pas corrigé (D55). */
export class MetresCoverageError extends Error {
  constructor() {
    super(t('measurements.warnings.blockedTitle'))
    this.name = 'MetresCoverageError'
  }
}

/** Suffixe ajouté au nom de fichier selon la version (« -client » ou « -execution »). */
export const VERSION_FILE_SUFFIX: Record<MetresVersion, string> = {
  client: '-client',
  execution: '-execution',
}

export interface MetresExportOptions {
  format: MetresFormat
  /** Version du document ; absent : Exécution (le détail complet, comme avant M10 ter). */
  version?: MetresVersion
  /** Tout le bâtiment, ou seulement le niveau affiché. */
  scope: MetresScope
  includeFurniture: boolean
  /** Niveau affiché (pour `scope: 'level'`). */
  activeLevelId: string | null
  /** Nom saisi par l'utilisateur (l'extension est ajoutée si besoin). */
  fileName: string
  /** Réglages du PDF. */
  sheet: SheetFormat
  orientation: Orientation
  /** Avancement du PDF (0 à 1), pour la barre de progression (M24, 24.5). */
  onProgress?: (fraction: number) => void
  /**
   * PDF du bâtiment : un fichier par niveau, réunis dans un `.zip` (choix de l'utilisateur du
   * 2026-11-30 pour les grands bâtiments). Chaque fichier est celui de l'export « Niveau affiché ».
   */
  pdfPerLevel?: boolean
}

/**
 * Quantités du projet sans calcul de prix : métrés du bâtiment (ou d'un niveau) prêts à exporter.
 * Lance `MetresLevelMissingError` si le niveau demandé n'existe pas, `MetresCoverageError` si une
 * pièce laisse un manque ou déborde des murs (export refusé, D55).
 */
export function prepareMetres(project: Project, options: Pick<MetresExportOptions, 'scope' | 'includeFurniture' | 'activeLevelId'>) {
  const doc = project.document
  const fullBuilding = computeBuildingMeasurements(doc)
  let building = fullBuilding
  let furnitureSource = doc.elements
  if (options.scope === 'level') {
    const restricted = options.activeLevelId ? restrictToLevel(building, options.activeLevelId) : null
    if (!restricted || !options.activeLevelId) throw new MetresLevelMissingError()
    building = restricted
    furnitureSource = elementsOfLevel(doc.elements, options.activeLevelId)
  }
  if (metresWarnings(doc, building).some(isBlockingWarning)) throw new MetresCoverageError()
  const furniture: FurnitureCsvRow[] = options.includeFurniture ? furnitureCsvRows(furnitureSource) : []
  // Quantitatif traçable (M21) : quantités de métré du bâtiment, ou du niveau exporté.
  const { takeoff } = computeQuantities({ document: doc, scene: project.scene ?? null, building: fullBuilding })
  const quantities = options.scope === 'level' ? takeoff.filter((q) => q.levelId === options.activeLevelId) : takeoff
  return { building, furniture, quantities }
}

/**
 * Vignettes du plan pour le PDF Client : une par niveau qui a des murs (portée « bâtiment », du
 * plus bas au plus haut), ou celle du niveau exporté.
 */
function planThumbnails(project: Project, building: ReturnType<typeof prepareMetres>['building']): PlanThumbnail[] {
  const doc = project.document
  const model = buildBuildingModel(doc)
  const shown = new Set(building.levels.map((entry) => entry.level.id))
  const levels = [...(doc.levels ?? [])]
    .filter((level) => shown.has(level.id))
    .sort((a, b) => a.elevation - b.elevation)
  const thumbnails: PlanThumbnail[] = []
  for (const level of levels) {
    const drawing = levelPlanDrawing(model, level)
    if (drawing) thumbnails.push({ drawing, caption: t('measurements.client.planCaption', { levelName: level.name }) })
  }
  return thumbnails
}

/** Les tableaux de la version demandée. */
export function metresTables(
  building: ReturnType<typeof prepareMetres>['building'],
  furniture: ReturnType<typeof prepareMetres>['furniture'],
  version: MetresVersion,
  scope: MetresScope = 'building',
  quantities: readonly Quantity[] = [],
): MetresTable[] {
  const levelNames = new Map(building.levels.map((entry) => [entry.level.id, entry.level.name]))
  const extra = quantities.length > 0
    ? [buildQuantityTable(quantities, measurementsQuantitiesTexts, (id) => levelNames.get(id) ?? '', quantitySummary(quantities))]
    : []
  return version === 'client'
    ? buildClientTables(building, measurementsClientTexts, scope)
    : buildExecutionTables(building, measurementsCsvTexts, furniture, measurementsExecutionTexts, extra)
}

/** Exporte les métrés du projet (CSV en tableaux, CSV à plat, Excel ou PDF) et fait télécharger le fichier. */
export async function exportMetres(project: Project, options: MetresExportOptions): Promise<void> {
  const { building, furniture, quantities } = prepareMetres(project, options)
  const version = options.version ?? 'execution'
  const client = version === 'client'
  // En-tête des fichiers : la version Client a son titre et sa remarque, sans la note technique.
  const labels: CsvLabels = client && measurementsCsvTexts.meta
    ? { ...measurementsCsvTexts, meta: clientMetaLabels(measurementsCsvTexts.meta, measurementsClientTexts) }
    : measurementsCsvTexts
  const tables = metresTables(building, furniture, version, options.scope, quantities)
  const date = formatDate(new Date())
  const meta: CsvMeta = { projectName: project.name, date }
  const suffix = VERSION_FILE_SUFFIX[version]

  if (options.format === 'pdf') {
    const sheet = sheetSize(options.sheet, options.orientation)
    const title = client ? t('measurements.client.pdfTitle') : t('measurements.pdf.title')
    const pdfOf = (
      part: { building: typeof building; tables: MetresTable[]; subtitle: string },
      onProgress?: (fraction: number) => void,
    ) =>
      buildMetresPdf(part.tables, sheet, {
        title,
        units: `${labels.meta?.units ?? ''} : ${labels.meta?.unitsValue ?? ''}`,
        note: client ? t('measurements.client.pdfNote') : (labels.meta?.noteValue ?? ''),
        continued: t('measurements.pdf.continued'),
        cartouche: {
          projectName: project.name,
          subtitle: part.subtitle,
          dateLabel: t('measurements.pdf.dateLabel'),
          date,
          sheetLabel: t('measurements.pdf.sheetLabel'),
          sheet: options.sheet.toUpperCase(),
          pageLabel: t('measurements.pdf.pageLabel'),
        },
        watermark: projectWatermark(project.document),
      }, client ? planThumbnails(project, part.building) : [], onProgress)

    const levels = sortLevels(project.document.levels ?? [])
    if (options.pdfPerLevel && options.scope === 'building' && levels.length > 1) {
      // Un PDF par niveau (celui de l'export « Niveau affiché »), du plus bas au plus haut, dans un zip.
      // Même nom que le PDF du bâtiment (suffixe de version compris), sans son extension.
      const stem = exportFileName(options.fileName.replace(/\.zip$/i, ''), 'pdf', t('measurements.csvFallbackName'), suffix).replace(/\.pdf$/i, '')
      const names = levelFileNames(stem, levels, 'pdf')
      const files: NamedFile[] = []
      for (const [i, level] of levels.entries()) {
        const part = prepareMetres(project, { ...options, scope: 'level', activeLevelId: level.id })
        const partTables = metresTables(part.building, part.furniture, version, 'level', part.quantities)
        const blob = await pdfOf(
          { building: part.building, tables: partTables, subtitle: `${title} — ${level.name}` },
          options.onProgress && ((f) => options.onProgress?.((i + f) / levels.length)),
        )
        files.push({ name: names[i], bytes: new Uint8Array(await blob.arrayBuffer()) })
      }
      const packed = packFiles(files, `${stem}.zip`, 'application/pdf')
      if (packed) downloadBlob(packed.blob, packed.name)
      return
    }
    const blob = await pdfOf({ building, tables, subtitle: title }, options.onProgress)
    downloadBlob(blob, exportFileName(options.fileName, 'pdf', t('measurements.csvFallbackName'), suffix))
    return
  }

  if (options.format === 'xlsx') {
    // Chargé à la demande : le code du fichier Excel ne pèse que lorsqu'on l'exporte.
    const { buildMetresXlsx } = await import('../../features/export/metresXlsx')
    const m = labels.meta
    const bytes = buildMetresXlsx(
      tables,
      m && {
        title: m.title,
        rows: [
          [m.project, project.name],
          [m.date, date],
          [m.app, m.appName],
          [m.units, m.unitsValue],
          [m.note, m.noteValue],
        ],
      },
      new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    )
    downloadBlob(
      new Blob([bytes as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      exportFileName(options.fileName, 'xlsx', t('measurements.csvFallbackName'), suffix),
    )
    return
  }

  const csv =
    options.format === 'flat' && version === 'execution'
      ? measurementsToFlatCsv(building, labels, furniture)
      : measurementsToCsv(building, labels, furniture, meta, tables)
  downloadBlob(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    exportFileName(options.fileName, 'csv', t('measurements.csvFallbackName'), suffix),
  )
}
