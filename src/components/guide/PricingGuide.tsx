import { ArrowDown } from 'lucide-react'
import { Link } from 'react-router'
import { useT } from '../../i18n/useT'
import GuideCard, { type GuideStep } from './GuideCard'

/**
 * Guide « comment le plan devient un devis » (2026-12-04) : quantité du plan, poste de la
 * bibliothèque, règle qui les relie, ligne du DQE. Exemple sans prix : le prix vient toujours de la
 * bibliothèque de l'utilisateur.
 */
export default function PricingGuide({
  canEdit,
  step,
  onStep,
  onClose,
}: {
  canEdit: boolean
  step: number
  onStep: (step: number) => void
  onClose: () => void
}) {
  const t = useT()
  const chip = 'rounded-md border border-border bg-muted/40 px-2 py-1 text-xs'
  const steps: GuideStep[] = [
    { title: t('guide.pricing.s1.title'), content: <p>{t('guide.pricing.s1.text')}</p> },
    { title: t('guide.pricing.s2.title'), content: <p>{t('guide.pricing.s2.text')}</p> },
    {
      title: t('guide.pricing.s3.title'),
      content: (
        <>
          <p>{t('guide.pricing.s3.text')}</p>
          <ul className="space-y-1">
            <li className={chip}>{t('guide.pricing.s3.quantity')}</li>
            <li className={chip}>{t('guide.pricing.s3.filter')}</li>
            <li className={chip}>{t('guide.pricing.s3.work')}</li>
            <li className={chip}>{t('guide.pricing.s3.waste')}</li>
          </ul>
        </>
      ),
    },
    {
      title: t('guide.pricing.s4.title'),
      content: (
        <>
          <div className="flex flex-col items-center gap-0.5 text-xs" aria-hidden="true">
            <span className={chip}>{t('guide.pricing.s4.flow1')}</span>
            <ArrowDown size={12} className="text-muted-foreground" />
            <span className={chip}>{t('guide.pricing.s4.flow2')}</span>
            <ArrowDown size={12} className="text-muted-foreground" />
            <span className={`${chip} border-primary/60`}>{t('guide.pricing.s4.flow3')}</span>
          </div>
          <p>{t('guide.pricing.s4.text')}</p>
          {canEdit ? (
            <Link
              to="/prix?onglet=rules"
              className="inline-flex rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {t('guide.pricing.s4.action')}
            </Link>
          ) : (
            <p className="text-xs text-muted-foreground">{t('dqe.start.askAdmin')}</p>
          )}
        </>
      ),
    },
  ]
  return <GuideCard title={t('guide.pricing.title')} steps={steps} step={step} onStep={onStep} onClose={onClose} />
}
