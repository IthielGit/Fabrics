import { X } from 'lucide-react'
import { useEffect, useId, type ReactNode } from 'react'
import { useT } from '../../i18n/useT'
import { Button } from '@fabrics/viewer/primitives'

export interface GuideStep {
  title: string
  content: ReactNode
}

/**
 * Carte d'un guide pas à pas (2026-12-04) : « Étape 2 sur 5 », un titre, une explication, Précédent /
 * Suivant. Elle flotte au-dessus du plan sans le bloquer : on suit les étapes en cliquant dans l'éditeur.
 */
export default function GuideCard({
  title,
  steps,
  step,
  onStep,
  onClose,
}: {
  title: string
  steps: readonly GuideStep[]
  step: number
  onStep: (step: number) => void
  onClose: () => void
}) {
  const t = useT()
  const titleId = useId()
  const index = Math.min(Math.max(step, 0), steps.length - 1)
  const current = steps[index]
  const last = index === steps.length - 1

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!current) return null
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="fixed bottom-24 left-1/2 z-[60] w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{title}</p>
          <h2 id={titleId} className="mt-0.5 text-base font-semibold text-foreground">
            {current.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('guide.close')}
          title={t('guide.close')}
          className="rounded p-1 text-muted-foreground hover:bg-accent"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 max-h-[50vh] space-y-2 overflow-y-auto text-foreground/90">{current.content}</div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ol className="flex gap-1" aria-hidden="true">
            {steps.map((s, i) => (
              <li key={s.title} className={`h-1.5 w-4 rounded-full ${i <= index ? 'bg-primary' : 'bg-muted'}`} />
            ))}
          </ol>
          <span className="text-xs text-muted-foreground">{t('guide.step', { n: index + 1, total: steps.length })}</span>
        </div>
        <div className="flex gap-2">
          {index > 0 && (
            <Button size="sm" type="button" variant="outline" className="px-3 py-1.5" onClick={() => onStep(index - 1)}>
              {t('guide.previous')}
            </Button>
          )}
          <Button size="sm" type="button" variant="default" className="px-3 py-1.5" onClick={() => (last ? onClose() : onStep(index + 1))}>
            {last ? t('guide.finish') : t('guide.next')}
          </Button>
        </div>
      </div>
    </div>
  )
}
