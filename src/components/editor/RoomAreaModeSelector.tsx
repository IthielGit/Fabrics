import type { RoomAreaMode } from '../../types/document'
import { ROOM_AREA_MODES, type RoomAreas } from '../../features/measurements/roomArea'
import { formatArea } from '../../features/units/format'
import { useT } from '../../i18n/useT'
import { useEditorStore } from '../../stores/editorStore'
import { SEGMENTED_BAR, segmentClass } from '../ui/segmented'

/**
 * Convention de la surface des pièces (M24 ter A1) : les trois totaux du niveau côte à côte ; le choix
 * vaut pour tout le projet (étiquettes du plan, panneau de la pièce, Métrés, plans exportés).
 */
export default function RoomAreaModeSelector({ mode, totals }: { mode: RoomAreaMode; totals: RoomAreas }) {
  const t = useT()
  const updatePlanSettings = useEditorStore((state) => state.updatePlanSettings)
  return (
    <div className="mt-3">
      <div role="group" aria-label={t('measurements.areaMode.label')} className={`${SEGMENTED_BAR} w-full`}>
        {ROOM_AREA_MODES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            title={t(`measurements.areaMode.hint.${value}`)}
            onClick={() => updatePlanSettings({ areaMode: value })}
            className={`${segmentClass(mode === value)} flex flex-1 flex-col items-center leading-tight`}
          >
            <span>{t(`measurements.areaMode.${value}`)}</span>
            <span className="tabular-nums text-[11px] opacity-80">{formatArea(totals[value])}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{t(`measurements.areaMode.hint.${mode}`)}</p>
    </div>
  )
}
