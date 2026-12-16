import { Info, Lock } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import type { Drawing } from '../../features/building/views/drawing'
import type { SheetTab } from '../../features/sheets/sheetViews'
import { useSheetView } from '../views/useSheetView'
import type { DxfScope } from '../../features/export/dxfFiles'
import { sanitizeFileName, type ExportFileType } from '../../features/export/fileName'
import { resolutionOptions } from '../../features/export/limits'
import {
  defaultOrientation,
  matchingSheetFormat,
  planPdfPlacement,
  PLAN_SCALES,
  sheetSize,
  type Orientation,
  type ScaleChoice,
  type SheetFormat,
} from '../../features/export/pdfLayout'
import { computeBuildingMeasurements } from '../../features/measurements/measurements'
import { isBlockingWarning, metresWarnings } from '../../features/measurements/warnings'
import { t } from '../../i18n/t'
import { useEditorStore } from '../../stores/editorStore'
import { Button } from '@fabrics/viewer/primitives'
import Choice from '../ui/Choice'
import Group from '../ui/ChoiceGroup'
import Modal from '../ui/Modal'
import { logAuditEvent } from '../../features/audit/auditApi'
import { downloadProjectBackup } from './backupActions'
import { exportIfcFile, exportProject } from './exportProject'
import MetresWarningList from './MetresWarningList'
import { VERSION_FILE_SUFFIX, type MetresFormat, type MetresScope, type MetresVersion } from './exportMetres'
import ExportProgressBar from './ExportProgressBar'
import { suggestPdfPerLevel } from '../../features/export/levelFiles'
import { useActivePlanLevelId } from '../../editor-host/planLevel'
import ExportPreview from './ExportPreview'
import WatermarkOptions from './WatermarkOptions'
import { DEFAULT_SHEET_SET } from '../../features/sheets/sheetSet'

/** Fenêtre « Exporter » : PNG, JPG, PDF et, pour un plan, CSV des métrés. */
export default function ExportDialog({ onClose }: { onClose: () => void }) {
  const project = useEditorStore((state) => state.project)
  if (!project) return null
  // Le contenu est remis à zéro à chaque ouverture : la fenêtre est démontée à la fermeture.
  if (project.kind === 'plan') return <PlanExportForm key={project.id} onClose={onClose} />
  return <ExportForm key={project.id} onClose={onClose} />
}

/**
 * Plan (M24 bis, U6) : PNG, JPG et PDF partent du dessin du niveau affiché, celui de l'écran Vues, avec
 * la cotation choisie dans l'éditeur.
 */
function PlanExportForm({ onClose }: { onClose: () => void }) {
  const activeLevelId = useActivePlanLevelId()
  const mode = useEditorStore((state) => state.dimensioningMode)
  const tab = useMemo<SheetTab>(() => ({ kind: 'level', levelId: activeLevelId ?? '' }), [activeLevelId])
  const view = useSheetView(tab)
  const planDrawing = useCallback(
    (fontMm?: number) => (view.parts ? view.parts(fontMm, mode).main : view.build(fontMm, mode)),
    [view, mode],
  )
  return <ExportForm onClose={onClose} planDrawing={planDrawing} />
}

function ExportForm({
  onClose,
  planDrawing,
}: {
  onClose: () => void
  planDrawing?: (fontMm?: number) => Drawing | null
}) {
  const project = useEditorStore((state) => state.project)
  const document = project?.document
  const isPlan = project?.kind === 'plan'
  const activeLevelId = useActivePlanLevelId()

  // Un plan s'exporte niveau par niveau : le dessin du niveau affiché. Le CSV couvre tout le bâtiment.
  const previewDrawing = useMemo(() => (isPlan ? (planDrawing?.() ?? null) : null), [isPlan, planDrawing])
  const extent = useMemo(
    () => (previewDrawing ? { x: 0, y: 0, width: previewDrawing.width, height: previewDrawing.height } : null),
    [previewDrawing],
  )
  const measurements = useMemo(
    () => computeBuildingMeasurements({ elements: document?.elements ?? [], levels: document?.levels, sceneQuantities: document?.sceneQuantities }),
    [document?.elements, document?.levels, document?.sceneQuantities],
  )
  const hasMeasures = measurements.total.rooms.length > 0 || measurements.total.walls.length > 0

  // Zone exportée, dans l'unité du document.
  const region = useMemo(() => {
    if (!project) return null
    if (isPlan) return extent
    return { x: 0, y: 0, width: project.document.page.width, height: project.document.page.height }
  }, [project, isPlan, extent])

  const options = useMemo(
    () =>
      region && project ? resolutionOptions(region.width, region.height, project.document.unit) : [],
    [region, project],
  )

  const [type, setType] = useState<ExportFileType>('png')
  // B4 : le champ montre déjà le nom qui sera écrit (sans « : » ni autre caractère interdit).
  const [fileName, setFileName] = useState(sanitizeFileName(project?.name ?? '', ''))
  const [multiplier, setMultiplier] = useState<number>(() =>
    options.find((o) => o.multiplier === 1 && o.allowed)
      ? 1
      : (options.find((o) => o.allowed)?.multiplier ?? 1),
  )
  const [sheet, setSheet] = useState<SheetFormat>(() =>
    project && !isPlan
      ? (matchingSheetFormat(project.document.page.width, project.document.page.height) ?? 'a4')
      : 'a4',
  )
  const [orientation, setOrientation] = useState<Orientation>(() =>
    region ? defaultOrientation(region.width, region.height) : 'portrait',
  )
  // C3 : indice de révision du jeu de feuilles, le même que celui de l'écran Vues, enregistré avec le plan.
  const storedSheets = document?.plan?.sheets
  const [revision, setRevision] = useState(storedSheets?.revision ?? DEFAULT_SHEET_SET.revision)
  const [scale, setScale] = useState<ScaleChoice>(() => {
    const wanted = project?.document.plan?.scale
    return PLAN_SCALES.find((s) => s === wanted) ?? 50
  })
  // Métrés : présentation, périmètre et mobilier.
  const [metresFormat, setMetresFormat] = useState<MetresFormat>('xlsx')
  // S'ouvre sur la version affichée dans le panneau Métrés ; la changer ici ne change pas le panneau.
  const [metresVersion, setMetresVersion] = useState<MetresVersion>(() => useEditorStore.getState().metresVersion)
  const [metresScope, setMetresScope] = useState<MetresScope>('building')
  const [includeFurniture, setIncludeFurniture] = useState(true)
  // DXF : un fichier par niveau (D60) ; le niveau affiché, ou tous dans un zip.
  const [dxfScope, setDxfScope] = useState<DxfScope>('level')
  const levelCount = document?.levels?.length ?? 0
  // Grand bâtiment : un PDF des métrés par niveau, proposé d'office (choix de l'utilisateur, M24).
  const [pdfPerLevel, setPdfPerLevel] = useState(() => suggestPdfPerLevel(document?.elements.length ?? 0, levelCount))
  const [busy, setBusy] = useState(false)
  // Avancement de l'export en cours (null : inconnu) ; la barre n'apparaît qu'après 1 s (M24, 24.5).
  const [progress, setProgress] = useState<number | null>(null)
  // Contrôle avant export : métrés (selon le périmètre) ou plan (niveau affiché). Un manque ou un
  // débord bloque l'export (D55) ; les autres points sont seulement listés, pour les métrés.
  const warnings = useMemo(() => {
    if (!isPlan || !document) return []
    const levelId =
      type === 'csv'
        ? metresScope === 'level'
          ? activeLevelId
          : null
        : (type === 'dxf' && dxfScope === 'building') || type === 'ifc'
          ? null
          : activeLevelId
    const all = metresWarnings(document, measurements, levelId)
    return type === 'csv' ? all : all.filter(isBlockingWarning)
  }, [isPlan, type, document, measurements, metresScope, dxfScope, activeLevelId])
  const [failed, setFailed] = useState(false)
  // Remarques d'un export IFC réussi (M22) : la fenêtre reste ouverte pour les lire.
  const [notes, setNotes] = useState<string[]>([])

  if (!project) return null

  const planPlacement =
    isPlan && region ? planPdfPlacement(region, sheetSize(sheet, orientation), scale) : null

  // Le niveau affiché n'existe plus (le périmètre « niveau affiché » n'a plus de sens).
  const levelMissing =
    type === 'csv' &&
    metresScope === 'level' &&
    !measurements.levels.some((entry) => entry.level.id === activeLevelId)
  const emptyMessage =
    type === 'csv'
      ? levelMissing
        ? t('export.metres.levelMissing')
        : hasMeasures
          ? null
          : t('export.csvEmpty')
      : isPlan && !extent
        ? t('export.planEmpty')
        : null
  // Les métrés en PDF ont leur propre mise en page : ni échelle ni emprise.
  const metresPdf = type === 'csv' && metresFormat === 'pdf'
  const fileExtension =
    type === 'csv'
      ? metresFormat === 'pdf'
        ? 'pdf'
        : metresFormat === 'xlsx'
          ? 'xlsx'
          : 'csv'
      : type === 'dxf' && dxfScope === 'building' && levelCount > 1
        ? 'zip'
        : type
  const planDoesNotFit = type === 'pdf' && planPlacement !== null && !planPlacement.fits
  const selectedOption = options.find((o) => o.multiplier === multiplier)
  const tooBig = (type === 'png' || type === 'jpg') && selectedOption?.allowed === false
  // Manque ou débord dans ce qui est exporté : export refusé tant que ce n'est pas corrigé (D55).
  const blockingWarnings = warnings.filter(isBlockingWarning)
  const otherWarnings = warnings.filter((w) => !isBlockingWarning(w))
  const canSubmit = !busy && emptyMessage === null && !planDoesNotFit && !tooBig && blockingWarnings.length === 0

  const handleSubmit = async () => {
    setBusy(true)
    setProgress(null)
    setFailed(false)
    setNotes([])
    // Laisse l'écran afficher « Export en cours » et la barre avant un calcul qui occupe la page.
    await new Promise((resolve) => setTimeout(resolve, 0))
    try {
      if (type === 'ifc') {
        const found = await exportIfcFile(project, { fileName })
        void logAuditEvent('export', project.id, { format: 'ifc', file: fileName })
        if (found.length > 0) setNotes(found)
        else onClose()
        return
      }
      const typedRevision = revision.trim() || DEFAULT_SHEET_SET.revision
      if (isPlan && type === 'pdf' && typedRevision !== (storedSheets?.revision ?? DEFAULT_SHEET_SET.revision)) {
        useEditorStore.getState().updatePlanSettings({ sheets: { ...(storedSheets ?? DEFAULT_SHEET_SET), revision: typedRevision } })
      }
      await exportProject(project, {
        type,
        fileName,
        multiplier,
        sheet,
        orientation,
        scale,
        metres: { format: metresFormat, version: metresVersion, scope: metresScope, includeFurniture, pdfPerLevel },
        dxfScope,
        onProgress: setProgress,
        planDrawing,
        revision: isPlan ? typedRevision : undefined,
      })
      void logAuditEvent('export', project.id, { format: type, file: fileName })
      onClose()
    } catch (error) {
      // Gardé dans la console : sans lui, la vraie cause d'un échec est invisible.
      console.error('Export échoué', error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const types: { id: ExportFileType; label: string }[] = [
    { id: 'png', label: t('export.formatPng') },
    { id: 'jpg', label: t('export.formatJpg') },
    { id: 'pdf', label: t('export.formatPdf') },
    ...(isPlan
      ? [
          { id: 'csv' as const, label: t('export.formatCsv') },
          { id: 'dxf' as const, label: t('export.formatDxf') },
          { id: 'ifc' as const, label: t('export.formatIfc') },
        ]
      : []),
  ]

  return (
    <Modal
      title={t('export.title')}
      onClose={onClose}
      // B7 : titre et boutons fixes, seul le contenu défile sur un petit écran.
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          {/* Sauvegarde complète du projet (M24, 24.3, D24-3), relisible par « Restaurer » sur l'accueil. */}
          <Button type="button" variant="outline"
            className="mr-auto"
            title={t('backup.downloadHint')}
            onClick={() => {
              const current = useEditorStore.getState().project
              if (!current) return
              void downloadProjectBackup(current)
                .then(() => {
                  useEditorStore.getState().setNotice(t('backup.downloaded'), 'success')
                  void logAuditEvent('backup', current.id)
                })
                .catch((error: unknown) => {
                  console.error('Sauvegarde :', error)
                  useEditorStore.getState().setNotice(t('backup.failed'), 'error')
                })
            }}
          >
            {t('backup.download')}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="button" variant="default" onClick={handleSubmit} disabled={!canSubmit}>
            {busy ? t('export.working') : t('export.submit')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Group label={t('export.format')} columns>
          {types.map((item) => (
            <Choice
              key={item.id}
              name="export-format"
              checked={type === item.id}
              onSelect={() => setType(item.id)}
            >
              {item.label}
            </Choice>
          ))}
        </Group>
        <p className="-mt-2 text-xs text-slate-500">{t(`export.formatHint.${type}`)}</p>

        <div className="space-y-1">
          <label htmlFor="export-file-name" className="text-sm font-medium text-slate-900">
            {t('export.fileName')}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="export-file-name"
              type="text"
              value={fileName}
              maxLength={200}
              onChange={(event) => setFileName(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <span className="text-sm text-slate-500">
              {type === 'csv' ? VERSION_FILE_SUFFIX[metresVersion] : ''}.{fileExtension}
            </span>
          </div>
        </div>

        {(type === 'png' || type === 'jpg') && region && (
          <Group label={t('export.resolution')}>
            {options.map((option) => (
              <Choice
                key={option.multiplier}
                name="export-resolution"
                checked={multiplier === option.multiplier}
                disabled={!option.allowed}
                title={option.allowed ? undefined : t('export.resolutionTooBig')}
                onSelect={() => setMultiplier(option.multiplier)}
              >
                {!option.allowed && <Lock size={12} aria-hidden="true" className="shrink-0 text-slate-500" />}
                <span className="font-medium">{t('export.multiplier', { value: String(option.multiplier).replace('.', ',') })}</span>
                <span className="text-xs text-slate-500">
                  {t('export.pixelSize', { width: option.size.width, height: option.size.height })}
                </span>
              </Choice>
            ))}
          </Group>
        )}
        {/* Raison visible des résolutions grisées (M24 quater B7) : l'infobulle seule passait inaperçue. */}
        {(type === 'png' || type === 'jpg') && region && options.some((option) => !option.allowed) && (
          <p className="flex items-start gap-1.5 text-xs text-slate-600">
            <Info size={14} aria-hidden="true" className="mt-px shrink-0 text-slate-500" />
            {t('export.resolutionTooBig')}
          </p>
        )}
        {tooBig && <p className="text-sm text-red-600">{t('export.tooBig')}</p>}

        {type === 'csv' && (
          <>
            <Group label={t('export.metres.version')}>
              {(['client', 'execution'] as const).map((value) => (
                <Choice
                  key={value}
                  name="export-metres-version"
                  checked={metresVersion === value}
                  onSelect={() => {
                    setMetresVersion(value)
                    // Les données à plat n'existent qu'en Exécution.
                    if (value === 'client' && metresFormat === 'flat') setMetresFormat('xlsx')
                  }}
                >
                  {t(`export.metres.${value}`)}
                </Choice>
              ))}
            </Group>
            <p className="-mt-2 text-xs text-slate-500">{t(`export.metres.versionHint.${metresVersion}`)}</p>
            <Group label={t('export.metres.format')}>
              {(metresVersion === 'client' ? (['xlsx', 'pdf', 'tables'] as const) : (['xlsx', 'pdf', 'tables', 'flat'] as const)).map((value) => (
                <Choice
                  key={value}
                  name="export-metres-format"
                  checked={metresFormat === value}
                  onSelect={() => {
                    setMetresFormat(value)
                    if (value === 'pdf') setOrientation('landscape')
                  }}
                >
                  {t(`export.metres.${value}`)}
                </Choice>
              ))}
            </Group>
            <p className="-mt-2 text-xs text-slate-500">{t(`export.metres.hint.${metresFormat}`)}</p>
            <Group label={t('export.metres.scope')}>
              <Choice
                name="export-metres-scope"
                checked={metresScope === 'building'}
                onSelect={() => setMetresScope('building')}
              >
                {t('export.metres.building')}
              </Choice>
              <Choice
                name="export-metres-scope"
                checked={metresScope === 'level'}
                onSelect={() => setMetresScope('level')}
              >
                {t('export.metres.level')}
              </Choice>
            </Group>
            {metresFormat === 'pdf' && metresScope === 'building' && levelCount > 1 && (
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={pdfPerLevel} onChange={(event) => setPdfPerLevel(event.target.checked)} />
                  {t('export.metres.pdfPerLevel')}
                </label>
                <p className="text-xs text-slate-500">{t('export.metres.pdfPerLevelHint')}</p>
              </div>
            )}
            {/* La version Client n'a pas de mobilier : l'option n'a pas de sens. */}
            {metresVersion === 'execution' && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={includeFurniture}
                  onChange={(event) => setIncludeFurniture(event.target.checked)}
                />
                {t('export.metres.furniture')}
              </label>
            )}
          </>
        )}

        {type === 'dxf' && levelCount > 1 && (
          <Group label={t('export.dxf.scope')}>
            <Choice name="export-dxf-scope" checked={dxfScope === 'level'} onSelect={() => setDxfScope('level')}>
              {t('export.dxf.level')}
            </Choice>
            <Choice
              name="export-dxf-scope"
              checked={dxfScope === 'building'}
              onSelect={() => setDxfScope('building')}
            >
              {t('export.dxf.building')}
            </Choice>
          </Group>
        )}

        {(type === 'pdf' || metresPdf) && (
          <>
            <Group label={t('export.sheet')}>
              <Choice name="export-sheet" checked={sheet === 'a4'} onSelect={() => setSheet('a4')}>
                A4
              </Choice>
              <Choice name="export-sheet" checked={sheet === 'a3'} onSelect={() => setSheet('a3')}>
                A3
              </Choice>
              <Choice name="export-sheet" checked={sheet === 'a2'} onSelect={() => setSheet('a2')}>
                A2
              </Choice>
            </Group>
            <Group label={t('export.orientation')}>
              <Choice
                name="export-orientation"
                checked={orientation === 'portrait'}
                onSelect={() => setOrientation('portrait')}
              >
                {t('export.portrait')}
              </Choice>
              <Choice
                name="export-orientation"
                checked={orientation === 'landscape'}
                onSelect={() => setOrientation('landscape')}
              >
                {t('export.landscape')}
              </Choice>
            </Group>
            <WatermarkOptions idPrefix="export" />
          </>
        )}

        {type === 'pdf' && isPlan && planPlacement && (
          <>
            <Group label={t('export.scale')}>
              {PLAN_SCALES.map((value) => (
                <Choice
                  key={value}
                  name="export-scale"
                  checked={scale === value}
                  onSelect={() => setScale(value)}
                >
                  {t('export.scaleOption', { scale: value })}
                </Choice>
              ))}
              <Choice name="export-scale" checked={scale === 'fit'} onSelect={() => setScale('fit')}>
                {t('export.scaleFit')}
              </Choice>
            </Group>
            {planDoesNotFit && (
              <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                {t('export.scaleDoesNotFit', { scale: typeof scale === 'number' ? scale : 0 })}
                {planPlacement.fittingScale !== null
                  ? t('export.scaleSuggestion', { fitting: planPlacement.fittingScale })
                  : t('export.scaleNoSuggestion')}
                {planPlacement.fittingScale !== null && (
                  <button
                    type="button"
                    onClick={() => setScale(planPlacement.fittingScale as ScaleChoice)}
                    className="mt-2 block rounded-md border border-amber-600 bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700"
                  >
                    {t('export.applyScale', { scale: planPlacement.fittingScale })}
                  </button>
                )}
              </p>
            )}
            {scale === 'fit' && (
              <p className="text-sm text-slate-600">
                {t('export.scaleFitNote', { scale: Math.round(planPlacement.scale) })}
              </p>
            )}
            {scale !== 'fit' && <p className="text-sm text-slate-600">{t('export.printHint')}</p>}
            <div className="space-y-1">
              <label htmlFor="export-revision" className="text-sm font-medium text-slate-900">
                {t('export.revision')}
              </label>
              <input
                id="export-revision"
                type="text"
                value={revision}
                maxLength={8}
                onChange={(event) => setRevision(event.target.value)}
                className="w-24 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500">{t('export.revisionHint')}</p>
            </div>
          </>
        )}

        {/* C6 : ce qui sera produit (le plan 2D du niveau affiché, jamais la vue 3D) et son aperçu. */}
        {isPlan && previewDrawing && (type === 'png' || type === 'jpg' || type === 'pdf') && (
          <ExportPreview
            drawing={previewDrawing}
            levelName={document?.levels?.find((l) => l.id === activeLevelId)?.name ?? ''}
            page={type === 'pdf' && planPlacement ? { sheet: sheetSize(sheet, orientation), rect: planPlacement.rect } : null}
          />
        )}

        {emptyMessage === null && (
          <>
            <MetresWarningList
              warnings={blockingWarnings}
              title={t('measurements.warnings.blockedTitle')}
              note={t('measurements.warnings.blockedNote')}
              tone="error"
              interactive
              onNavigate={onClose}
            />
            <MetresWarningList
              warnings={otherWarnings}
              title={t('measurements.warnings.exportTitle')}
              note={t('measurements.warnings.exportNote')}
            />
          </>
        )}
        {emptyMessage && <p className="text-sm text-slate-600">{emptyMessage}</p>}
        {busy && <ExportProgressBar fraction={progress} />}
        {failed && (
          <p role="alert" className="text-sm text-red-600">
            {t('export.failed')}
          </p>
        )}
        {notes.length > 0 && (
          <div role="status" className="rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
            <p className="font-medium">{t('export.ifc.doneTitle')}</p>
            <ul className="mt-1 list-disc pl-5">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  )
}
