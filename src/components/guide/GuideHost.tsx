import { useGuideStore } from '../../stores/guideStore'
import { usePricingStore } from '../../stores/pricingStore'
import PricingGuide from './PricingGuide'
import WallMaterialGuide from './WallMaterialGuide'

/** Affiche le guide pas à pas ouvert, au-dessus de l'éditeur (il survit au changement d'onglet). */
export default function GuideHost() {
  const guide = useGuideStore((state) => state.guide)
  const step = useGuideStore((state) => state.step)
  const setStep = useGuideStore((state) => state.setStep)
  const closeGuide = useGuideStore((state) => state.closeGuide)
  const canEdit = usePricingStore((state) => state.workspace?.role === 'admin')

  if (!guide) return null
  if (guide.kind === 'wallMaterial') {
    return <WallMaterialGuide key={guide.warning.wallId} warning={guide.warning} step={step} onStep={setStep} onClose={closeGuide} />
  }
  return <PricingGuide canEdit={canEdit} step={step} onStep={setStep} onClose={closeGuide} />
}
