import { CheckCircle2, Circle, CircleDot } from 'lucide-react'
import { Link } from 'react-router'
import { setupSteps } from '../../features/pricing/setupSteps'
import { useT } from '../../i18n/useT'
import { useGuideStore } from '../../stores/guideStore'
import { usePricingStore } from '../../stores/pricingStore'
import { Button } from '@fabrics/viewer/primitives'

/**
 * Mise en route du DQE (2026-12-04), à la place de « Aucune règle dans cet espace » : ce qu'il manque
 * pour chiffrer le plan, en trois étapes cochées d'après la bibliothèque, chacune avec son onglet.
 */
export default function DqeGettingStarted({ canEdit }: { canEdit: boolean }) {
  const t = useT()
  const priceItems = usePricingStore((state) => state.priceItems.length)
  const workItems = usePricingStore((state) => state.workItems.length)
  const rules = usePricingStore((state) => state.rules.length)
  const openGuide = useGuideStore((state) => state.openGuide)
  const steps = setupSteps({ priceItems, workItems, rules })

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
      <div>
        <h3 className="font-semibold text-foreground">{t('dqe.start.title')}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{t('dqe.start.intro')}</p>
      </div>
      <ol className="space-y-2">
        {steps.map((step) => (
          <li
            key={step.id}
            className={`flex gap-2 rounded-md border p-2 text-xs ${step.current ? 'border-amber-500/60 bg-background' : 'border-border bg-background/50'}`}
          >
            {step.done ? (
              <CheckCircle2 size={16} className="mt-px shrink-0 text-emerald-400" aria-hidden="true" />
            ) : step.current ? (
              <CircleDot size={16} className="mt-px shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <Circle size={16} className="mt-px shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-medium text-foreground">
                {t(`dqe.start.${step.id}.title`)}
                <span className={step.done ? 'text-emerald-400' : step.current ? 'text-amber-400' : 'text-muted-foreground'}>
                  {step.done ? t('dqe.start.count', { count: step.count }) : step.current ? t('dqe.start.next') : t('dqe.start.todo')}
                </span>
              </p>
              <p className="mt-0.5 text-muted-foreground">{t(`dqe.start.${step.id}.text`)}</p>
              {canEdit && !step.done && (
                <Link
                  to={`/prix?onglet=${step.tab}`}
                  className="mt-1 inline-block rounded border border-border px-2 py-0.5 font-medium text-foreground hover:bg-accent"
                >
                  {t('dqe.start.open')}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
      {!canEdit && <p className="text-xs text-muted-foreground">{t('dqe.start.askAdmin')}</p>}
      <Button size="sm" type="button" variant="outline" className="px-3 py-1.5" onClick={() => openGuide({ kind: 'pricing' })}>
        {t('dqe.start.example')}
      </Button>
    </div>
  )
}
