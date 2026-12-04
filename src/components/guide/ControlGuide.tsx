import { showSidebarPanel } from '@pascal-app/editor'
import { CheckCircle2, Circle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { controlKey, type ControlItem } from '../../features/measurements/controls'
import { useT } from '../../i18n/useT'
import { useEditorStore } from '../../stores/editorStore'
import { usePricingStore } from '../../stores/pricingStore'
import { controlText } from '../editor/controlText'
import { usePlanControls } from '../editor/usePlanControls'
import { canFixWarning, fixWarning, focusWarning } from '../editor/warningActions'
import { fr } from '../../i18n/fr'
import Button from '../ui/Button'
import { controlGuideContent, controlGuideKind } from './controlGuides'
import GuideCard, { type GuideStep } from './GuideCard'

/** Onglet DQE de l'éditeur (`PascalEditorPage`). */
const DQE_TAB_ID = 'fabrics-dqe'

/**
 * Guide pas à pas d'un point de l'onglet « Contrôles » (2026-12-04) : ce qui ne va pas et pourquoi,
 * montrer l'élément, comment corriger (les clics exacts), vérifier. Le dernier pas voit tout seul
 * quand le point a disparu de la liste.
 */
export default function ControlGuide({
  item,
  step,
  onStep,
  onClose,
}: {
  item: ControlItem
  step: number
  onStep: (step: number) => void
  onClose: () => void
}) {
  const t = useT()
  const kind = controlGuideKind(item)
  const content = controlGuideContent[kind]
  const key = controlKey(item)
  const resolved = !usePlanControls().some((other) => controlKey(other) === key)
  const setSelection = useEditorStore((state) => state.setSelection)
  const canEditPrices = usePricingStore((state) => state.workspace?.role === 'admin')
  const [shown, setShown] = useState(false)

  const status = (
    <p
      role="status"
      className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs ${
        resolved ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-border bg-muted/40 text-muted-foreground'
      }`}
    >
      {resolved ? <CheckCircle2 size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
      {resolved ? t('guide.control.resolved') : t('guide.control.notResolved')}
    </p>
  )

  // Étape 2 : montrer l'élément (plan), ou ouvrir l'endroit où le point se règle (DQE, bibliothèque).
  const show = () => {
    if (item.source === 'plan') focusWarning(item.warning)
    else if (item.extra.kind === 'duplicateId') setSelection([item.extra.id])
    else if (item.extra.kind === 'dqeUncovered') setSelection(item.extra.elementIds)
    else showSidebarPanel(DQE_TAB_ID)
    setShown(true)
  }
  const showLabel = item.source === 'plan' || item.extra.kind === 'duplicateId' || item.extra.kind === 'dqeUncovered'
    ? t('guide.control.showOnPlan')
    : t('guide.control.openDqe')
  const fixable = item.source === 'plan' && canFixWarning(item.warning)

  const steps: GuideStep[] = [
    {
      title: t('guide.control.whatTitle'),
      content: (
        <>
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-xs">{controlText(item, t)}</p>
          <p>{t(content.why)}</p>
        </>
      ),
    },
    {
      title: t('guide.control.showTitle'),
      content: (
        <>
          <p>{t(content.where)}</p>
          <Button variant="primary" className="px-3 py-1.5" onClick={show}>
            {showLabel}
          </Button>
          {shown && <p className="text-xs text-muted-foreground">{t('guide.control.shown')}</p>}
        </>
      ),
    },
    {
      title: t('guide.control.howTitle'),
      content: (
        <>
          <ol className="list-decimal space-y-1.5 pl-5">
            {content.how.map((id) => (
              <li key={id}>{t(id)}</li>
            ))}
          </ol>
          {fixable && item.source === 'plan' && (
            <div className="rounded-md border border-border bg-muted/40 p-2 text-xs">
              <p className="mb-1.5">{t('guide.control.autoFix')}</p>
              <Button variant="primary" className="px-3 py-1.5" onClick={() => fixWarning(item.warning)}>
                {item.warning.kind === 'wallGap' ? fr.measurements.warnings.fixGap : fr.measurements.warnings.fixOverlap}
              </Button>
            </div>
          )}
          {content.library && (
            canEditPrices ? (
              <Link
                to={`/prix?onglet=${content.library}`}
                className="inline-flex rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-accent"
              >
                {t('guide.control.openLibrary')}
              </Link>
            ) : (
              <p className="text-xs text-muted-foreground">{t('dqe.start.askAdmin')}</p>
            )
          )}
          {status}
        </>
      ),
    },
    {
      title: t('guide.control.checkTitle'),
      content: (
        <>
          <p>{t('guide.control.checkText')}</p>
          {status}
        </>
      ),
    },
  ]

  return <GuideCard title={t(content.title)} steps={steps} step={step} onStep={onStep} onClose={onClose} />
}
