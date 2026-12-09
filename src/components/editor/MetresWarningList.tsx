import { AlertTriangle } from 'lucide-react'
import type { MetresWarning } from '../../features/measurements/warnings'
import { t } from '../../i18n/t'
import { metresWarningAdvice, metresWarningText } from './metresWarningText'
import { fixButtonText, focusWarning, fixWarning } from './warningActions'
import { useGuideStore } from '../../stores/guideStore'
import { WARNING_GROUP } from '../../features/measurements/controls'

/** Au-delà, la liste est raccourcie (« … et 3 autres »). */
const MAX_SHOWN = 8

/**
 * Liste des points à vérifier dans les métrés. Avec `interactive`, un clic affiche le niveau,
 * sélectionne l'élément et surligne la zone concernée sur le plan.
 */
export default function MetresWarningList({
  warnings,
  title,
  note,
  interactive = false,
  tone = 'warning',
  onNavigate,
}: {
  warnings: readonly MetresWarning[]
  title: string
  note?: string
  interactive?: boolean
  /** `error` : problème qui bloque l'export (rouge). */
  tone?: 'warning' | 'error'
  /** Appelé après un clic (par exemple pour fermer la fenêtre Exporter et montrer le plan). */
  onNavigate?: () => void
}) {
  if (warnings.length === 0) return null
  const shown = warnings.slice(0, MAX_SHOWN)

  const handleClick = (warning: MetresWarning) => {
    focusWarning(warning)
    onNavigate?.()
  }

  return (
    <div
      role="alert"
      className={`rounded border px-2 py-1.5 text-xs ${
        tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      <p className="mb-1 flex items-center gap-1 font-semibold">
        <AlertTriangle size={12} aria-hidden="true" />
        {title}
      </p>
      <ul className="space-y-0.5">
        {shown.map((warning, i) => (
          <li key={i} className={interactive ? 'rounded bg-white/60 p-1.5' : undefined}>
            {metresWarningText(warning)}
            {interactive && (
              <p className="mt-0.5 opacity-90">
                <span className="font-semibold">{t('measurements.warnings.whatToDo')}</span> {metresWarningAdvice(warning)}
              </p>
            )}
            {interactive && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleClick(warning)}
                  className="rounded border border-slate-400 bg-white px-1.5 py-px font-medium text-slate-800 hover:bg-slate-100"
                >
                  {t('measurements.warnings.seeOnPlan')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    useGuideStore.getState().openGuide({ kind: 'control', item: { source: 'plan', group: WARNING_GROUP[warning.kind], warning } })
                    onNavigate?.()
                  }}
                  className="rounded border border-slate-400 bg-white px-1.5 py-px font-medium text-slate-800 hover:bg-slate-100"
                >
                  {t('measurements.warnings.guideMe')}
                </button>
                {'fix' in warning && warning.fix && (
                  <button
                    type="button"
                    onClick={() => fixWarning(warning)}
                    title={fixButtonText(warning).hint}
                    className="rounded border border-amber-500 bg-white px-1.5 py-px font-medium text-amber-900 hover:bg-amber-100"
                  >
                    {fixButtonText(warning).label}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {warnings.length > MAX_SHOWN && <p className="mt-1">{t('measurements.warnings.more', { count: warnings.length - MAX_SHOWN })}</p>}
      {note && <p className="mt-1">{note}</p>}
    </div>
  )
}
