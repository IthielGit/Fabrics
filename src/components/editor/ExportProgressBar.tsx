import { t } from '../../i18n/t'

/**
 * Barre de progression d'un export (M24, 24.5, D24-0 : toute attente de plus d'une seconde montre sa
 * progression). Invisible pendant la première seconde (un export rapide ne la montre jamais).
 * `fraction` connue : la barre avance ; inconnue : une bande parcourt la barre.
 */
export default function ExportProgressBar({ fraction }: { fraction: number | null }) {
  const percent = fraction === null ? null : Math.round(Math.min(1, Math.max(0, fraction)) * 100)
  return (
    <div className="appear-late space-y-1" role="status" aria-live="polite">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        aria-label={t('export.progress', { percent: percent === null ? 'none' : percent })}
      >
        {percent === null ? (
          <div className="slide-across h-full w-1/3 rounded-full bg-indigo-500" />
        ) : (
          <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-200" style={{ width: `${percent}%` }} />
        )}
      </div>
      <p className="text-xs text-neutral-600">{t('export.progress', { percent: percent === null ? 'none' : percent })}</p>
    </div>
  )
}
