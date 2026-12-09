import { ChevronDown } from 'lucide-react'
import { useT } from '../../i18n/useT'

/** Croquis du panneau « Mur » de Fabrics, la liste « Préréglage » entourée : montre où cliquer. */
export default function WallPanelSketch() {
  const t = useT()
  return (
    <div aria-hidden="true" className="mx-auto w-60 select-none rounded-lg border border-border bg-sidebar p-2 text-[11px] shadow-inner">
      <p className="mb-1.5 font-semibold text-foreground">{t('guide.wall.sketch.wall')}</p>
      <p className="text-muted-foreground">{t('guide.wall.sketch.type')}</p>
      <div className="mb-2 mt-0.5 rounded bg-muted/60 px-2 py-0.5 text-foreground">{t('guide.wall.sketch.standard')}</div>
      <p className="font-medium text-foreground">{t('guide.wall.sketch.composition')}</p>
      <div className="relative mt-0.5 flex items-center gap-2">
        <span className="text-muted-foreground">{t('guide.wall.sketch.preset')}</span>
        <span className="flex flex-1 items-center justify-between rounded border-2 border-amber-400 bg-background px-1.5 py-0.5 text-foreground ring-4 ring-amber-400/25">
          {t('guide.wall.sketch.none')}
          <ChevronDown size={11} />
        </span>
      </div>
      <p className="mt-1 text-right font-semibold text-amber-400">↑ {t('guide.wall.sketch.here')}</p>
      <p className="mt-1 text-muted-foreground/70">{t('guide.wall.sketch.dimensions')} …</p>
    </div>
  )
}
