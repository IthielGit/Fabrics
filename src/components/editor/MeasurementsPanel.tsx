import { Download, FileSpreadsheet } from 'lucide-react'
import { Fragment, useDeferredValue, useMemo } from 'react'
import { buildClientTables } from '../../features/measurements/clientView'
import {
  computeBuildingMeasurements,
  computeMeasurements,
} from '../../features/measurements/measurements'
import { buildCeilingTable, cellText } from '../../features/measurements/tables'
import { ROOM_AREA_MODES, roomAreaIn, roomAreaModeOf, roomAreaReadings, type RoomAreas } from '../../features/measurements/roomArea'
import { type MetresWarning, isBlockingWarning, isSurfaceWarning, metresWarnings } from '../../features/measurements/warnings'
import { formatArea, formatLength, formatVolume } from '../../features/units/format'
import { t } from '../../i18n/t'
import { measurementsCsvTexts, measurementsClientTexts } from '../../i18n/labels'
import { useT } from '../../i18n/useT'
import { useActivePlanLevelId, showPlanLevel } from '../../editor-host/planLevel'
import { useEditorStore } from '../../stores/editorStore'
import { Button } from '@fabrics/viewer/primitives'
import { SEGMENTED_BAR, segmentClass } from '../ui/segmented'
import { exportMetres } from './exportMetres'
import SiteMeasuresTable from './SiteMeasuresTable'
import SlabsTable from './SlabsTable'
import QuantitiesSection from './QuantitiesSection'
import TakeoffRulesSection from './TakeoffRulesSection'
import WallLayersTable from './WallLayersTable'
import MeasureTable from './MeasureTable'
import RoomAreaModeSelector from './RoomAreaModeSelector'

/** Les points à vérifier ont leur onglet « Contrôles » : ici, seulement leur nombre et un bouton. */
function SurfaceWarnings({ warnings, onOpenControls }: { warnings: readonly MetresWarning[]; onOpenControls?: () => void }) {
  const t = useT()
  if (warnings.length === 0 || !onOpenControls) return null
  const blocked = warnings.some(isBlockingWarning)
  return (
    <p
      role="status"
      className={`flex items-center justify-between gap-2 rounded border px-2 py-1.5 text-xs ${
        blocked ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      {t('controls.summary', { count: warnings.length })}
      <button type="button" onClick={onOpenControls} className="rounded border border-current px-1.5 py-px font-medium hover:bg-white/60">
        {t('controls.openTab')}
      </button>
    </p>
  )
}

const HEAD = 'px-1 py-1 text-left text-xs font-medium text-slate-600'

/**
 * Ordre d'affichage des colonnes de la vue Client : les surfaces passent juste après les colonnes de
 * texte (niveau, pièce), pour qu'on les voie sans faire défiler (périmètre et hauteur suivent).
 * Seul l'affichage change : le fichier exporté garde son ordre.
 */
function clientColumnOrder(columns: readonly { header: string; align: string }[]): number[] {
  const surfaceHeaders: string[] = [t('measurements.client.floorArea'), t('measurements.client.livingArea')]
  const indexes = columns.map((_, i) => i)
  const left = indexes.filter((i) => columns[i].align === 'left')
  const surfaces = indexes.filter((i) => surfaceHeaders.includes(columns[i].header))
  const others = indexes.filter((i) => !left.includes(i) && !surfaces.includes(i))
  return [...left, ...surfaces, ...others]
}
const NUMBER = 'whitespace-nowrap px-1 py-1 text-right tabular-nums'
/**
 * Colonne « Nom » (pièces, murs, plafonds) : seule colonne qui identifie la ligne, elle prend la place
 * dont elle a besoin et passe à la ligne au lieu d'être coupée (« Mur ext… » rendait les murs
 * impossibles à distinguer). Le nom complet reste aussi dans l'infobulle.
 */
const NAME = 'min-w-24 break-words px-1 py-1'

/** Panneau « Métrés » d'un plan : tableau des pièces, tableau des murs, totaux, export Excel et CSV. */
export default function MeasurementsPanel({ onOpenControls }: { onOpenControls?: () => void } = {}) {
  const projectName = useEditorStore((state) => state.project?.name ?? '')
  const isPlan = useEditorStore((state) => state.project?.kind === 'plan')
  const elements = useEditorStore((state) => state.project?.document.elements)
  const levels = useEditorStore((state) => state.project?.document.levels)
  const sceneQuantities = useEditorStore((state) => state.project?.document.sceneQuantities)
  // Convention de surface du projet (M24 ter A1) : la même que l'étiquette des pièces sur le plan.
  const areaMode = useEditorStore((state) => roomAreaModeOf(state.project?.document.plan))
  const activeLevelId = useActivePlanLevelId()
  const selectedIds = useEditorStore((state) => state.selectedIds)
  const setSelection = useEditorStore((state) => state.setSelection)

  // Version affichée et exportée : un réglage d'interface partagé avec la fenêtre Exporter, pas une donnée du document.
  const version = useEditorStore((state) => state.metresVersion)
  const setVersion = useEditorStore((state) => state.setMetresVersion)
  // Recalculé à chaque modification du document, en différé (M24, 24.5) : pendant une saisie, le plan
  // se met à jour d'abord ; les métrés suivent sans bloquer la frappe ni le glisser.
  const deferredElements = useDeferredValue(elements)
  const deferredLevels = useDeferredValue(levels)
  const deferredQuantities = useDeferredValue(sceneQuantities)
  const building = useMemo(
    () => computeBuildingMeasurements({ elements: deferredElements ?? [], levels: deferredLevels, sceneQuantities: deferredQuantities }),
    [deferredElements, deferredLevels, deferredQuantities],
  )
  // Surfaces douteuses (superpositions, trémies, espace non couvert entre les murs) : signalées, jamais corrigées.
  const surfaceWarnings = useMemo(
    () => metresWarnings({ elements: deferredElements ?? [], levels: deferredLevels }, building).filter(isSurfaceWarning),
    [deferredElements, deferredLevels, building],
  )

  // Les trois surfaces de chaque pièce, par le calcul unique (`roomArea.ts`) que lisent aussi les étiquettes.
  const roomAreasById = useMemo(
    () => new Map(roomAreaReadings(building, deferredElements ?? []).map((reading) => [reading.roomId, reading.areas])),
    [building, deferredElements],
  )

  if (!isPlan) return null
  const active = building.levels.find((entry) => entry.level.id === activeLevelId)
  const measurements = active?.measurements ?? computeMeasurements([])
  const { rooms, walls, platforms, stairs, roofs, openings, totals } = measurements
  // Plafonds du niveau affiché (le tableau complet du bâtiment est dans les exports).
  const ceilingTable = active
    ? buildCeilingTable({ ...building, levels: [active] }, measurementsCsvTexts.ceilings)
    : null
  const areasOf = (roomId: string): RoomAreas =>
    roomAreasById.get(roomId) ?? { interior: 0, axis: 0, habitable: 0 }
  const roomAreaTotals = Object.fromEntries(
    ROOM_AREA_MODES.map((mode) => [mode, rooms.reduce((sum, room) => sum + areasOf(room.id)[mode], 0)]),
  ) as RoomAreas
  const levelWarnings = surfaceWarnings.filter((w) => 'levelId' in w && w.levelId === activeLevelId)
  // Le niveau affiché est vide : on le dit ; le CSV, lui, couvre tout le bâtiment.
  const isEmpty =
    rooms.length === 0 &&
    walls.length === 0 &&
    platforms.length === 0 &&
    stairs.length === 0 &&
    roofs.length === 0
  const buildingEmpty =
    building.total.rooms.length === 0 &&
    building.total.walls.length === 0 &&
    building.total.platforms.length === 0 &&
    building.total.stairs.length === 0 &&
    building.total.roofs.length === 0
  // Manque ou débord quelque part dans le bâtiment : les exports du panneau (tout le bâtiment) sont refusés.
  const blocked = surfaceWarnings.some(isBlockingWarning)
  const exportTitle = buildingEmpty
    ? t('measurements.exportDisabled')
    : blocked
      ? t('measurements.warnings.blockedButton')
      : undefined

  // Exports du panneau : tout le bâtiment, dans la version affichée.
  const runExport = async (format: 'xlsx' | 'tables') => {
    const project = useEditorStore.getState().project
    if (!project) return
    try {
      await exportMetres(project, {
        format,
        version,
        scope: 'building',
        includeFurniture: true,
        activeLevelId: null,
        fileName: `${projectName} ${t('measurements.csvFileSuffix')}`,
        sheet: 'a4',
        orientation: 'landscape',
      })
    } catch {
      useEditorStore.getState().setNotice(t('export.failed'), 'error')
    }
  }
  // Export principal : un vrai fichier Excel (onglets, nombres, totaux en formules).
  const handleExportExcel = () => runExport('xlsx')
  const handleExport = () => runExport('tables')

  const rowClass = (id: string) =>
    `cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${
      selectedIds.includes(id) ? 'bg-indigo-50' : ''
    }`

  return (
    <section aria-label={t('measurements.title')} className="p-4">
      <div
        role="group"
        aria-label={t('measurements.versionLabel')}
        className={`${SEGMENTED_BAR} mb-3 w-full`}
      >
        {(['client', 'execution'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={version === value}
            onClick={() => setVersion(value)}
            className={`${segmentClass(version === value)} flex-1`}
          >
            {t(`export.metres.${value}`)}
          </button>
        ))}
      </div>
      <p className="-mt-1 mb-3 text-xs leading-relaxed text-slate-600">{t(`export.metres.versionHint.${version}`)}</p>
      <h2 className="sr-only">{t('measurements.title')}</h2>
      <div className="flex items-center gap-2">
        <Button type="button"
          variant="default"
          onClick={handleExportExcel}
          disabled={buildingEmpty || blocked}
          title={exportTitle ?? t('measurements.exportExcelHint')}
          className="flex-1 justify-center"
        >
          <FileSpreadsheet size={16} aria-hidden="true" />
          {t('measurements.exportExcel')}
        </Button>
        <Button type="button" variant="outline"
          onClick={handleExport}
          disabled={buildingEmpty || blocked}
          title={exportTitle}
          className="justify-center"
        >
          <Download size={16} aria-hidden="true" />
          {t('measurements.exportCsv')}
        </Button>
      </div>
      {/* La raison du blocage est écrite, pas seulement dans une infobulle. */}
      {exportTitle && (
        <p
          className={blocked ? 'mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900' : 'mt-2 text-xs text-slate-500'}
          role="status"
        >
          {exportTitle}
        </p>
      )}

      {version === 'client' && (
        <div className="mt-3 space-y-4">
          {buildingEmpty && <p className="text-sm text-slate-500">{t('measurements.empty')}</p>}
          <SurfaceWarnings warnings={surfaceWarnings} onOpenControls={onOpenControls} />
          {buildClientTables(building, measurementsClientTexts).map((table) => {
            const order = clientColumnOrder(table.columns)
            return (
              // Plusieurs colonnes dans un panneau étroit : défilement horizontal plutôt que des chiffres écrasés.
              <div key={table.id} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="pb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {table.title}
                  </caption>
                  <thead>
                    <tr>
                      {order.map((j) => (
                        <th
                          key={table.columns[j].header}
                          className={`${HEAD} ${table.columns[j].align === 'right' ? 'text-right' : ''}`}
                        >
                          {table.columns[j].header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((cells, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        {order.map((j) => (
                          <td key={j} className={table.columns[j].align === 'right' ? NUMBER : 'px-1 py-1'}>
                            {cellText(cells[j])}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {table.total && (
                      <tr className="border-t border-slate-300 font-semibold">
                        {order.map((j) => (
                          <td key={j} className={table.columns[j].align === 'right' ? NUMBER : 'px-1 py-1'}>
                            {cellText(table.total![j])}
                          </td>
                        ))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )
          })}
        </div>
      )}

      {version === 'execution' && (
        <>
      {active && building.levels.length > 1 && (
        <p className="mt-2 text-xs font-medium text-slate-600">
          {t('measurements.level')} : {active.level.name}
        </p>
      )}

      {isEmpty && <p className="mt-3 text-sm text-slate-500">{t('measurements.empty')}</p>}

      {levelWarnings.length > 0 && (
        <div className="mt-3">
          <SurfaceWarnings warnings={levelWarnings} onOpenControls={onOpenControls} />
        </div>
      )}

      {rooms.length > 0 && <RoomAreaModeSelector mode={areaMode} totals={roomAreaTotals} />}

      {rooms.length > 0 && (
        <MeasureTable
          className="mt-3"
          title={t('measurements.rooms')}
          columns={[
            t('measurements.name'),
            t('measurements.area'),
            t('measurements.perimeter'),
          ]}
        >
          <tbody>
            {rooms.map((room) => (
              <Fragment key={room.id}>
                <tr onClick={() => setSelection([room.id])} className={rowClass(room.id)}>
                  <td className={NAME} title={room.name}>{room.name}</td>
                  <td className={NUMBER}>{formatArea(roomAreaIn(areasOf(room.id), areaMode))}</td>
                  <td className={NUMBER}>{formatLength(room.perimeter)}</td>
                </tr>
                {room.voidArea > 0 && (
                  <tr onClick={() => setSelection([room.id])} className="cursor-pointer text-xs text-slate-500">
                    <td className="px-1 pb-1" colSpan={3}>
                      {t('stairs.voidArea')} −{formatArea(room.voidArea)} · {t('stairs.netArea')}{' '}
                      {formatArea(room.netArea)}
                    </td>
                  </tr>
                )}
                {room.voidOverflow && (
                  <tr>
                    <td className="px-1 pb-1 text-xs text-red-700" colSpan={3}>
                      {t('stairs.voidOverflow')}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.total')}</td>
              <td className={NUMBER}>{formatArea(roomAreaTotals[areaMode])}</td>
              <td />
            </tr>
          </tfoot>
        </MeasureTable>
      )}
      {rooms.length > 0 && <p className="mt-1 text-xs text-slate-500">{t(`measurements.areaNote.${areaMode}`)}</p>}
      {ceilingTable && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="pb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              {ceilingTable.title}
            </caption>
            <thead>
              <tr>
                {ceilingTable.columns.slice(1).map((column) => (
                  <th key={column.header} className={`${HEAD} ${column.align === 'right' ? 'text-right' : ''}`}>
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ceilingTable.rows.map((cells, i) => (
                <tr key={i} className="border-t border-slate-100">
                  {cells.slice(1).map((cell, j) => (
                    <td
                      key={j}
                      className={ceilingTable.columns[j + 1].align === 'right' ? NUMBER : NAME}
                      title={ceilingTable.columns[j + 1].align === 'right' ? undefined : cellText(cell)}
                    >
                      {cellText(cell)}
                    </td>
                  ))}
                </tr>
              ))}
              {ceilingTable.total && (
                <tr className="border-t border-slate-300 font-semibold">
                  {ceilingTable.total.slice(1).map((cell, j) => (
                    <td key={j} className={ceilingTable.columns[j + 1].align === 'right' ? NUMBER : 'px-1 py-1'}>
                      {cellText(cell)}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-slate-500">{ceilingTable.note}</p>
        </div>
      )}

      {walls.length > 0 && (
        <MeasureTable
          className="mt-4"
          title={t('measurements.walls')}
          columns={[
            t('measurements.name'),
            t('measurements.length'),
            t('measurements.wallGrossArea'),
            t('measurements.wallNetArea'),
          ]}
        >
          <tbody>
            {walls.map((wall) => (
              <tr key={wall.id} onClick={() => setSelection([wall.id])} className={rowClass(wall.id)}>
                <td className={NAME} title={wall.name}>{wall.name}</td>
                <td className={NUMBER}>{formatLength(wall.length)}</td>
                <td className={NUMBER}>{formatArea(wall.wallArea)}</td>
                <td className={NUMBER}>{formatArea(wall.netArea)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.total')}</td>
              <td className={NUMBER}>{formatLength(totals.wallLength)}</td>
              <td className={NUMBER}>{formatArea(totals.wallArea)}</td>
              <td className={NUMBER}>{formatArea(totals.wallNetArea)}</td>
            </tr>
          </tfoot>
        </MeasureTable>
      )}
      {walls.length > 0 && openings.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">{t('measurements.netAreaNote')}</p>
      )}
      <WallLayersTable walls={walls} />
      <SlabsTable levelId={active?.level.id ?? null} />
      <SiteMeasuresTable />

      {stairs.length > 0 && (
        <MeasureTable
          className="mt-4"
          title={t('measurements.stairs')}
          columns={[
            t('measurements.name'),
            t('measurements.stairRisers'),
            t('measurements.stairRiserHeight'),
            t('measurements.stairTreads'),
          ]}
        >
          <tbody>
            {stairs.map((stair) => (
              <tr
                key={stair.id}
                onClick={() => setSelection([stair.id])}
                className={rowClass(stair.id)}
                title={
                  stair.status === 'too-short'
                    ? t('stairs.tooShort', { length: formatLength(Math.ceil(stair.requiredRun ?? 0)) })
                    : stair.status === 'no-level-above'
                      ? t('stairs.noLevelAbove')
                      : `${t('stairs.treadDepth')} : ${formatLength(stair.treadDepth ?? 0)} · ${t('stairs.width')} : ${formatLength(stair.width)}`
                }
              >
                <td className={`max-w-20 truncate px-1 py-1 ${stair.status === 'ok' ? '' : 'text-red-700'}`}>
                  {stair.name}
                </td>
                <td className={NUMBER}>{stair.risers ?? '—'}</td>
                <td className={NUMBER}>
                  {stair.riserHeight === null ? '—' : formatLength(stair.riserHeight)}
                </td>
                <td className={NUMBER}>{stair.treads ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </MeasureTable>
      )}

      {platforms.length > 0 && (
        <MeasureTable
          className="mt-4"
          title={t('measurements.platforms')}
          columns={[
            t('measurements.name'),
            t('measurements.area'),
            t('measurements.platformVolume'),
          ]}
        >
          <tbody>
            {platforms.map((platform) => (
              <tr
                key={platform.id}
                onClick={() => setSelection([platform.id])}
                className={rowClass(platform.id)}
                title={`${t('measurements.platformElevation')} : +${formatLength(platform.elevation)} · ${t('measurements.thickness')} : ${formatLength(platform.thickness)}`}
              >
                <td className="max-w-20 truncate px-1 py-1">{platform.name}</td>
                <td className={NUMBER}>{formatArea(platform.area)}</td>
                <td className={NUMBER}>{formatVolume(platform.volume)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.total')}</td>
              <td className={NUMBER}>{formatArea(totals.platformArea)}</td>
              <td className={NUMBER}>{formatVolume(totals.platformVolume)}</td>
            </tr>
          </tfoot>
        </MeasureTable>
      )}

      {roofs.length > 0 && (
        <MeasureTable
          className="mt-4"
          title={t('measurements.roofs')}
          columns={[
            t('measurements.name'),
            t('measurements.roofRealArea'),
            t('measurements.roofRidge'),
          ]}
        >
          <tbody>
            {roofs.map((roof) => (
              <tr
                key={roof.id}
                onClick={() => setSelection([roof.id])}
                className={rowClass(roof.id)}
                title={
                  roof.problem
                    ? t(`roof.problems.${roof.problem}`)
                    : t('measurements.roofDetails', { shape: t(`roof.shapes.${roof.shape}`), pitch: roof.pitch ?? 'none', eaves: formatLength(Math.round(roof.eaveLength)), gables: roof.gableCount })
                }
              >
                <td className={`max-w-20 truncate px-1 py-1 ${roof.problem ? 'text-red-600' : ''}`}>{roof.name}</td>
                <td className={NUMBER}>{formatArea(roof.realArea)}</td>
                <td className={NUMBER}>{formatLength(Math.round(roof.ridgeLength))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.total')}</td>
              <td className={NUMBER}>{formatArea(totals.roofRealArea)}</td>
              <td className={NUMBER}>{formatLength(Math.round(totals.roofRidgeLength))}</td>
            </tr>
          </tfoot>
        </MeasureTable>
      )}

      {openings.length > 0 && (
        <MeasureTable
          className="mt-4"
          title={t('measurements.openings')}
          columns={[
            t('measurements.name'),
            t('measurements.openingSize'),
            t('measurements.area'),
          ]}
        >
          <tbody>
            {openings.map((opening) => (
              <tr
                key={opening.id}
                onClick={() => setSelection([opening.id])}
                className={rowClass(opening.id)}
                title={`${t(`elements.${opening.kind}`)} · ${t('measurements.openingWall')} : ${opening.wallName}`}
              >
                <td className="max-w-20 truncate px-1 py-1">{opening.name}</td>
                <td className={NUMBER}>
                  {opening.width} × {opening.height}
                </td>
                <td className={NUMBER}>{formatArea(opening.area)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.total')}</td>
              <td />
              <td className={NUMBER}>{formatArea(totals.openingsArea)}</td>
            </tr>
          </tfoot>
        </MeasureTable>
      )}
      {openings.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">
          {t('measurements.openingCounts', { doors: totals.doors, windows: totals.windows, bays: totals.bays })}
        </p>
      )}

      {building.levels.length > 1 && (
        <MeasureTable
          className="mt-5"
          title={t('measurements.buildingTitle')}
          columns={[
            t('measurements.level'),
            t('measurements.levelRoomArea'),
            t('measurements.levelWallLength'),
            t('measurements.levelWallNetArea'),
          ]}
        >
          <tbody>
            {building.levels.map(({ level, measurements: m }) => (
              <tr
                key={level.id}
                onClick={() => showPlanLevel(level.id)}
                title={t('levels.activate')}
                className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${
                  level.id === activeLevelId ? 'bg-indigo-50' : ''
                }`}
              >
                <td className="max-w-20 truncate px-1 py-1">{level.name}</td>
                <td className={NUMBER}>{formatArea(m.totals.roomArea)}</td>
                <td className={NUMBER}>{formatLength(m.totals.wallLength)}</td>
                <td className={NUMBER}>{formatArea(m.totals.wallNetArea)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold">
              <td className="px-1 py-1">{t('measurements.building')}</td>
              <td className={NUMBER}>{formatArea(building.total.totals.roomArea)}</td>
              <td className={NUMBER}>{formatLength(building.total.totals.wallLength)}</td>
              <td className={NUMBER}>{formatArea(building.total.totals.wallNetArea)}</td>
            </tr>
          </tfoot>
        </MeasureTable>
      )}
      {building.levels.length > 1 && (
        <p className="mt-1 text-xs text-slate-500">{t('measurements.buildingNote')}</p>
      )}
        </>
      )}
      <QuantitiesSection building={building} levelId={active?.level.id ?? null} />
      <TakeoffRulesSection />
    </section>
  )
}
