import { useCallback, useMemo, useState } from 'react'
import { PAPER_TEXT_MM, type Drawing } from '../../features/building/views/drawing'
import { columnCartoucheCells, SHEET_STATUSES, type SheetInfo, type SheetStatus } from '../../features/export/cartouche'
import { DEFAULT_SHEET_SET } from '../../features/sheets/sheetSet'
import type { SheetSetSettings } from '../../types/document'
import { buildDrawingPdf } from '../../features/export/pdf'
import { projectWatermark } from '../../features/export/watermark'
import { drawingToSvg } from '../../features/export/svg'
import { exportFileName } from '../../features/export/fileName'
import {
  defaultOrientation,
  planPdfPlacement,
  PLAN_SCALES,
  SHEET_FORMATS,
  sheetSize,
  type Orientation,
  type ScaleChoice,
  type SheetFormat,
} from '../../features/export/pdfLayout'
import { t } from '../../i18n/t'
import { viewsTexts } from '../../i18n/labels'
import { formatDate } from '../../lib/date'
import { downloadBlob } from '../../lib/download'
import { blockingSurfaceWarnings } from '../../features/measurements/warnings'
import { useEditorStore } from '../../stores/editorStore'
import MetresWarningList from '../editor/MetresWarningList'
import WatermarkOptions from '../editor/WatermarkOptions'
import { Button } from '@fabrics/viewer/primitives'
import Choice from '../ui/Choice'
import Group from '../ui/ChoiceGroup'
import Modal from '../ui/Modal'

interface ViewsPdfDialogProps {
  /**
   * Construit le dessin avec une hauteur de texte donnée (mm réels) ; sans argument, hauteur
   * automatique. `version` impose la cotation des plans (planche) ; absente : comme à l'écran.
   */
  build: (fontMm?: number, version?: 'client' | 'execution') => Drawing | null
  /** Titre de la vue (« Façade Nord », « Coupe A–A », « Planche »). */
  viewTitle: string
  /** Vrai pour la planche (qui contient des plans) : le cartouche montre la flèche du nord. */
  showNorth?: boolean
  /** Planche : choix de la cotation des plans ; `hasExecution` : une vue est cotée en Exécution à l'écran. */
  dimensioning?: { hasExecution: boolean }
  /** Type de plan en tête de la colonne de droite (« Plan de niveau »), gabarit de la référence (M20 20.4). */
  sheetKind: string
  /**
   * Pour le PDF : le dessin sans ses tableaux, et les tableaux à poser dans la colonne de droite. Absent :
   * le dessin de `build`, sans tableau.
   */
  parts?: (fontMm?: number, version?: 'client' | 'execution') => { main: Drawing | null; side: Drawing | null }
  /** Feuille dans le jeu (M20 20.7) : identifiant stable et numéro automatique (« 06 »). */
  sheetKey: string
  autoNumber: string
  onClose: () => void
}

type VersionChoice = 'screen' | 'client' | 'execution'
const VERSIONS: readonly VersionChoice[] = ['screen', 'client', 'execution']

const todayText = () => formatDate(new Date())

const EMPTY_DRAWING: Drawing = { width: 1, height: 1, polygons: [], lines: [], texts: [] }

/** Fenêtre « Exporter en PDF » de l'écran Vues : feuille, orientation, échelle, nom du fichier. */
export default function ViewsPdfDialog({
  build,
  viewTitle,
  showNorth = false,
  dimensioning,
  sheetKind,
  parts,
  sheetKey,
  autoNumber,
  onClose,
}: ViewsPdfDialogProps) {
  // Renseignements du jeu de feuilles, enregistrés avec le plan (donc gardés dans chaque version, M20 20.7).
  const storedSheets = useEditorStore((state) => state.project?.document.plan?.sheets)
  const updatePlanSettings = useEditorStore((state) => state.updatePlanSettings)
  const [sheetInfo, setInfo] = useState<SheetInfo>(() => {
    const stored = storedSheets ?? DEFAULT_SHEET_SET
    return { issuer: stored.issuer, revision: stored.revision, status: stored.status, sheetNumber: stored.numbers?.[sheetKey] ?? autoNumber }
  })
  const setSheetInfo = (patch: Partial<SheetInfo>) => setInfo((previous) => ({ ...previous, ...patch }))
  // À l'export : émetteur, indice, statut et n° saisi à la main (s'il diffère du numéro automatique).
  const saveSheetInfo = () => {
    const numbers = { ...(storedSheets?.numbers ?? {}) }
    const typed = sheetInfo.sheetNumber.trim()
    if (typed && typed !== autoNumber) numbers[sheetKey] = typed
    else delete numbers[sheetKey]
    const next: SheetSetSettings = {
      issuer: sheetInfo.issuer.trim(),
      revision: sheetInfo.revision.trim() || DEFAULT_SHEET_SET.revision,
      status: sheetInfo.status,
      ...(Object.keys(numbers).length > 0 ? { numbers } : {}),
    }
    if (JSON.stringify(next) !== JSON.stringify(storedSheets ?? DEFAULT_SHEET_SET)) updatePlanSettings({ sheets: next })
  }
  // Dessin principal : sans ses tableaux quand la vue les pose dans la colonne de droite.
  const mainOf = useCallback(
    (fontMm?: number, version?: 'client' | 'execution') => (parts ? parts(fontMm, version).main : build(fontMm, version)),
    [build, parts],
  )
  const projectName = useEditorStore((state) => state.project?.name ?? '')
  const northAngle = useEditorStore((state) => state.project?.document.plan?.northAngle ?? 0)
  const base = useMemo(() => mainOf() ?? EMPTY_DRAWING, [mainOf])
  // Une pièce laisse un manque ou déborde des murs (n'importe quel niveau) : export refusé (D55).
  const elements = useEditorStore((state) => state.project?.document.elements)
  const levels = useEditorStore((state) => state.project?.document.levels)
  const blocking = useMemo(
    () => (elements ? blockingSurfaceWarnings({ elements, levels }) : []),
    [elements, levels],
  )

  const [fileName, setFileName] = useState(`${projectName} ${viewTitle}`.trim())
  // Gabarit de la référence (D20-3 : A) : A2 paysage par défaut, colonne de droite et cartouche.
  const [sheet, setSheet] = useState<SheetFormat>('a2')
  const [orientation, setOrientation] = useState<Orientation>(() =>
    base.width >= base.height ? 'landscape' : defaultOrientation(base.width, base.height),
  )
  const [scale, setScale] = useState<ScaleChoice>(() => {
    // La plus grande échelle standard qui tient sur la feuille A2 ; sinon « Ajuster ».
    const size = sheetSize('a2', base.width >= base.height ? 'landscape' : 'portrait')
    return planPdfPlacement({ width: base.width, height: base.height }, size, 50, 'column').fittingScale ?? 'fit'
  })
  const [version, setVersion] = useState<VersionChoice>('screen')
  const forced = version === 'screen' ? undefined : version
  // Note sur les baies : imprimée sur tout document d'exécution (D39).
  const execution = version === 'execution' || (version === 'screen' && (dimensioning?.hasExecution ?? false))
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const size = sheetSize(sheet, orientation)
  // Les textes ont la même hauteur sur le papier (environ 7 pt) quelle que soit l'échelle : on
  // reconstruit le dessin avec la hauteur réelle qui donne cette hauteur à l'échelle choisie.
  const nominalScale =
    scale === 'fit' ? planPdfPlacement({ width: base.width, height: base.height }, size, 'fit', 'column').scale : scale
  const fontMm = PAPER_TEXT_MM * nominalScale
  const drawing = useMemo(() => mainOf(fontMm, forced) ?? EMPTY_DRAWING, [mainOf, fontMm, forced])
  const side = useMemo(() => (parts ? parts(fontMm, forced).side : null), [parts, fontMm, forced])
  const placement = planPdfPlacement({ width: drawing.width, height: drawing.height }, size, scale, 'column')
  const doesNotFit = !placement.fits

  const submit = async () => {
    if (blocking.length > 0) return
    setBusy(true)
    setFailed(false)
    try {
      const blob = await buildDrawingPdf(drawing, size, placement.rect, placement.scale, {
        projectName,
        subtitle: viewTitle,
        fields: [],
        column: {
          kind: sheetKind,
          issuer: sheetInfo.issuer,
          cells: columnCartoucheCells(
            sheetInfo,
            { exactScale: placement.exact, denominator: Math.round(placement.scale), date: todayText(), format: sheet },
            viewsTexts.sheetInfo,
          ),
          side,
        },
        northAngle: showNorth ? northAngle : undefined,
        northLabel: t('viewer3d.cardinal.north'),
        note: execution ? t('dimensioning.baysNote') : undefined,
        watermark: projectWatermark(useEditorStore.getState().project?.document),
      })
      downloadBlob(blob, exportFileName(fileName, 'pdf', t('views.pdfFallbackName')))
      saveSheetInfo()
      onClose()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  // SVG (M20 20.6) : le dessin seul, à la même échelle que le PDF, en calques par catégorie.
  const submitSvg = () => {
    if (blocking.length > 0) return
    const svg = drawingToSvg(drawing, {
      scale: placement.scale,
      title: `${projectName} ${viewTitle}`.trim(),
      layerNames: { ...viewsTexts.visibility.keys, base: t('views.svgBaseLayer') },
    })
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), exportFileName(fileName, 'svg', t('views.pdfFallbackName')))
    onClose()
  }

  return (
    <Modal title={t('views.pdfTitle', { view: viewTitle })} onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="views-pdf-name" className="text-sm font-medium text-slate-900">
            {t('export.fileName')}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="views-pdf-name"
              type="text"
              value={fileName}
              maxLength={200}
              onChange={(event) => setFileName(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <span className="text-sm text-slate-500">.pdf</span>
          </div>
        </div>

        {dimensioning && (
          <Group label={t('dimensioning.pdfVersion')}>
            {VERSIONS.map((value) => (
              <Choice key={value} name="views-version" checked={version === value} onSelect={() => setVersion(value)}>
                {t(`dimensioning.pdfOptions.${value}`)}
              </Choice>
            ))}
          </Group>
        )}
        {execution && <p className="text-xs text-slate-500">{t('dimensioning.baysNote')}</p>}

        <Group label={t('export.sheet')}>
          {SHEET_FORMATS.map((format) => (
            <Choice key={format} name="views-sheet" checked={sheet === format} onSelect={() => setSheet(format)}>
              {format.toUpperCase()}
            </Choice>
          ))}
        </Group>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-900">{t('views.sheetInfo.title')}</legend>
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2 flex flex-col gap-1 text-sm text-slate-700">
              {t('views.sheetInfo.issuer')}
              <input
                type="text"
                value={sheetInfo.issuer}
                maxLength={80}
                placeholder={t('views.sheetInfo.issuerPlaceholder')}
                onChange={(event) => setSheetInfo({ issuer: event.target.value })}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-700">
              {t('views.sheetInfo.sheetNumber')}
              <input
                type="text"
                value={sheetInfo.sheetNumber}
                maxLength={12}
                onChange={(event) => setSheetInfo({ sheetNumber: event.target.value })}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-700">
              {t('views.sheetInfo.revision')}
              <input
                type="text"
                value={sheetInfo.revision}
                maxLength={6}
                onChange={(event) => setSheetInfo({ revision: event.target.value })}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="col-span-2 flex flex-col gap-1 text-sm text-slate-700">
              {t('views.sheetInfo.status')}
              <select
                value={sheetInfo.status}
                onChange={(event) => setSheetInfo({ status: event.target.value as SheetStatus })}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              >
                {SHEET_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`views.sheetInfo.statuses.${status}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <Group label={t('export.orientation')}>
          <Choice
            name="views-orientation"
            checked={orientation === 'portrait'}
            onSelect={() => setOrientation('portrait')}
          >
            {t('export.portrait')}
          </Choice>
          <Choice
            name="views-orientation"
            checked={orientation === 'landscape'}
            onSelect={() => setOrientation('landscape')}
          >
            {t('export.landscape')}
          </Choice>
        </Group>
        <Group label={t('export.scale')}>
          {PLAN_SCALES.map((value) => (
            <Choice key={value} name="views-scale" checked={scale === value} onSelect={() => setScale(value)}>
              {t('export.scaleOption', { scale: value })}
            </Choice>
          ))}
          <Choice name="views-scale" checked={scale === 'fit'} onSelect={() => setScale('fit')}>
            {t('export.scaleFit')}
          </Choice>
        </Group>

        {doesNotFit && (
          <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            {t('views.pdfDoesNotFit', { scale: typeof scale === 'number' ? scale : 0 })}
            {placement.fittingScale !== null
              ? t('export.scaleSuggestion', { fitting: placement.fittingScale })
              : t('export.scaleNoSuggestion')}
          </p>
        )}
        {scale === 'fit' && (
          <p className="text-sm text-slate-600">{t('export.scaleFitNote', { scale: Math.round(placement.scale) })}</p>
        )}
        {scale !== 'fit' && <p className="text-xs text-slate-500">{t('export.printHint')}</p>}
        <WatermarkOptions idPrefix="views-pdf" />
        {failed && (
          <p role="alert" className="text-sm text-red-600">
            {t('export.failed')}
          </p>
        )}

        <MetresWarningList
          warnings={blocking}
          title={t('measurements.warnings.blockedPlanTitle')}
          note={t('measurements.warnings.blockedNote')}
          tone="error"
          interactive
          onNavigate={onClose}
        />
        <p className="text-xs text-slate-500">{t('views.svgNote')}</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="button" variant="outline" onClick={submitSvg} disabled={busy || blocking.length > 0}>
            {t('views.exportSvg')}
          </Button>
          <Button type="button" variant="default" onClick={submit} disabled={busy || doesNotFit || blocking.length > 0}>
            {busy ? t('export.working') : t('export.submit')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
