import { useState } from 'react'
import { CONTROL_GROUPS, countByGroup, groupControlItems, type ControlGroup, type ControlItem } from '../../features/measurements/controls'
import { useT, type Translate } from '../../i18n/useT'
import { useEditorStore } from '../../stores/editorStore'
import ControlGroupRow from './ControlGroupRow'
import { controlAdvice, controlText } from './controlText'
import { canFixWarning, fixButtonText, fixWarning, focusWarning } from './warningActions'
import { useGuideStore } from '../../stores/guideStore'
import { usePlanControls } from './usePlanControls'
import { useActivePlanLevelId } from '../../editor-host/planLevel'

/** Nombre de lignes montrées par groupe avant « … autres points ». */
const MAX_SHOWN = 25

const GROUP_TONE: Record<ControlGroup, string> = {
  fix: 'border-red-500/40 bg-red-500/10',
  check: 'border-amber-500/40 bg-amber-500/10',
  info: 'border-border bg-muted/30',
}
const BUTTON =
  'rounded border border-border bg-background px-1.5 py-px text-xs font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring'
/** « Me guider » : mis en avant, c'est le chemin conseillé à un débutant. */
const GUIDE_BUTTON =
  'rounded border border-primary/60 bg-primary px-1.5 py-px text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring'

function ControlRow({ item, t }: { item: ControlItem; t: Translate }) {
  const setSelection = useEditorStore((state) => state.setSelection)
  const openGuide = useGuideStore((state) => state.openGuide)
  const text = controlText(item, t)
  const advice = controlAdvice(item, t)
  const selectIds =
    item.source === 'extra' && item.extra.kind === 'dqeUncovered' ? item.extra.elementIds : null
  return (
    <li className={`rounded-md border p-2 text-xs ${GROUP_TONE[item.group]}`}>
      <p className="text-foreground">{text}</p>
      <p className="mt-0.5 text-muted-foreground">
        <span className="font-semibold">{t('controls.whatToDo')}</span> {advice}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {item.source === 'plan' && (
          <button type="button" className={BUTTON} onClick={() => focusWarning(item.warning)}>
            {t('controls.seeOnPlan')}
          </button>
        )}
        <button type="button" className={GUIDE_BUTTON} onClick={() => openGuide({ kind: 'control', item })}>
          {t('guide.open')}
        </button>
        {item.source === 'plan' && canFixWarning(item.warning) && (
          <button
            type="button"
            className={BUTTON}
            title={fixButtonText(item.warning).hint}
            onClick={() => fixWarning(item.warning)}
          >
            {fixButtonText(item.warning).label}
          </button>
        )}
        {selectIds && (
          <button type="button" className={BUTTON} onClick={() => setSelection(selectIds)}>
            {t('controls.select')}
          </button>
        )}
      </div>
    </li>
  )
}

/**
 * Onglet « Contrôles » (M24, 24.1) : tous les points à vérifier d'un plan en trois groupes, chacun avec
 * ce qui ne va pas, pourquoi, et un bouton « Voir sur le plan » (ou « Corriger » quand c'est sûr).
 */
export default function ControlsPanel() {
  const t = useT()
  const isPlan = useEditorStore((state) => state.project?.kind === 'plan')
  const levels = useEditorStore((state) => state.project?.document.levels)
  const activeLevelId = useActivePlanLevelId()
  const [scope, setScope] = useState<'all' | 'level'>('all')
  const items = usePlanControls(scope === 'level' ? activeLevelId : null)

  if (!isPlan) return null
  const counts = countByGroup(items)
  const hasLevels = (levels?.length ?? 0) > 1

  return (
    <section aria-label={t('controls.title')} className="space-y-4 p-4 text-sm">
      <div>
        <h2 className="text-base font-semibold">{t('controls.title')}</h2>
        <p className="text-xs text-muted-foreground">{t('controls.intro')}</p>
      </div>
      {hasLevels && (
        <div role="group" aria-label={t('controls.scopeLabel')} className="flex gap-1 rounded-lg bg-muted/40 p-1 text-xs">
          {(['all', 'level'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
              className={`flex-1 rounded-md px-2 py-1 font-medium ${scope === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {value === 'all' ? t('controls.scopeAll') : t('controls.scopeLevel')}
            </button>
          ))}
        </div>
      )}
      {items.length === 0 && (
        <p role="status" className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-2 text-xs text-emerald-600">
          {t('controls.allGood')}
        </p>
      )}
      {CONTROL_GROUPS.map((group) => {
        const inGroup = items.filter((item) => item.group === group)
        if (inGroup.length === 0) return null
        // B2 : les points identiques ne font qu'une entrée (le compte du titre reste celui des points).
        const entries = groupControlItems(inGroup)
        return (
          <div key={group} className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground">
              {t(`controls.group.${group}`)} ({counts[group]})
            </h3>
            <p className="text-xs text-muted-foreground">{t(`controls.group.${group}Hint`)}</p>
            <ul className="space-y-1.5">
              {entries.slice(0, MAX_SHOWN).map((entry, i) =>
                entry.type === 'group' ? (
                  <ControlGroupRow key={i} entry={entry} tone={GROUP_TONE[group]} t={t} />
                ) : (
                  <ControlRow key={i} item={entry.item} t={t} />
                ),
              )}
            </ul>
            {entries.length > MAX_SHOWN && (
              <p className="text-xs text-muted-foreground">{t('controls.more', { count: entries.length - MAX_SHOWN })}</p>
            )}
          </div>
        )
      })}
    </section>
  )
}
