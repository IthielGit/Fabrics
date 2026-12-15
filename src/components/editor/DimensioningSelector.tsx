import clsx from 'clsx'
import { Check, ChevronDown, Ruler } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type { DimensioningMode } from '../../features/dimensioning/types'
import type { FacadeChainKind } from '../../types/document'
import { t } from '../../i18n/t'
import { useEditorStore } from '../../stores/editorStore'
import { MENU_LIST, MENU_TRIGGER, menuItemClass } from '../ui/menuStyles'
import { useDismiss } from './useDismiss'

const MODES: readonly DimensioningMode[] = ['none', 'client', 'execution']
/** Chaînes de cotes des façades en Exécution (M24 ter C1), de la plus proche à la plus éloignée. */
const CHAINS: readonly FacadeChainKind[] = ['openings', 'walls', 'total']

/**
 * Réglage « Cotation » d'un plan (M10 ter lot B) : aucune cote automatique, version Client ou
 * version Exécution. Un bouton « Cotation  Aucune ▾ » qui ouvre la liste, placé dans la barre
 * « Niveau · Cotation » (M15 bis). État d'interface : changer de version ne modifie pas le document.
 */
export default function DimensioningSelector() {
  const isPlan = useEditorStore((state) => state.project?.kind === 'plan')
  const mode = useEditorStore((state) => state.dimensioningMode)
  const setMode = useEditorStore((state) => state.setDimensioningMode)
  const chains = useEditorStore((state) => state.project?.document.plan?.dimensionChains)
  const updatePlanSettings = useEditorStore((state) => state.updatePlanSettings)
  const hidden = chains?.hidden ?? []
  const toggleChain = (kind: FacadeChainKind) => {
    const next = hidden.includes(kind) ? hidden.filter((k) => k !== kind) : [...hidden, kind]
    const rest = { ...(chains ?? {}) }
    delete rest.hidden
    updatePlanSettings({ dimensionChains: next.length > 0 ? { ...rest, hidden: next } : rest })
  }
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(rootRef, open, close)

  if (!isPlan) return null

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('dimensioning.title')}
        onClick={() => setOpen((value) => !value)}
        className={MENU_TRIGGER}
      >
        <Ruler size={16} aria-hidden className="text-slate-500" />
        <span className="text-slate-500 max-sm:sr-only">{t('dimensioning.label')}</span>
        <span className={clsx('font-medium', mode !== 'none' ? 'text-indigo-700' : 'text-slate-900')}>
          {t(`dimensioning.modes.${mode}`)}
        </span>
        <ChevronDown size={14} aria-hidden className="text-slate-500" />
      </button>
      {open && (
        <div role="menu" aria-label={t('dimensioning.label')} className={MENU_LIST}>
          {MODES.map((value) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={mode === value}
              onClick={() => {
                setMode(value)
                setOpen(false)
              }}
              className={menuItemClass(mode === value)}
            >
              {t(`dimensioning.modes.${value}`)}
              {mode === value && <Check size={14} aria-hidden />}
            </button>
          ))}
          {/* C1 : chaque chaîne de façade s'affiche ou se masque à part ; on les déplace sur le plan. */}
          {mode === 'execution' && (
            <>
              <p className="border-t border-slate-200 px-3 pb-1 pt-2 text-xs font-medium text-slate-500">
                {t('dimensioning.chains.title')}
              </p>
              {CHAINS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={!hidden.includes(kind)}
                  onClick={() => toggleChain(kind)}
                  className={menuItemClass(!hidden.includes(kind))}
                >
                  {t(`dimensioning.chains.${kind}`)}
                  {!hidden.includes(kind) && <Check size={14} aria-hidden />}
                </button>
              ))}
              {chains?.offsets && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const rest = { ...chains }
                    delete rest.offsets
                    updatePlanSettings({ dimensionChains: rest })
                  }}
                  className={menuItemClass(false)}
                >
                  {t('dimensioning.chains.reset')}
                </button>
              )}
              <p className="px-3 pb-2 text-xs text-slate-500">{t('dimensioning.chains.hint')}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
