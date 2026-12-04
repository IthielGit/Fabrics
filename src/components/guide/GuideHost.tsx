import { controlKey } from '../../features/measurements/controls'
import { useGuideStore } from '../../stores/guideStore'
import { usePricingStore } from '../../stores/pricingStore'
import ControlGuide from './ControlGuide'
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
  if (guide.kind === 'pricing') return <PricingGuide canEdit={canEdit} step={step} onStep={setStep} onClose={closeGuide} />
  const { item } = guide
  // Le mur sans composition a son guide détaillé (croquis du panneau, quoi choisir dans la liste).
  if (item.source === 'plan' && item.warning.kind === 'wallNoMaterial') {
    return <WallMaterialGuide key={item.warning.wallId} warning={item.warning} step={step} onStep={setStep} onClose={closeGuide} />
  }
  return <ControlGuide key={controlKey(item)} item={item} step={step} onStep={setStep} onClose={closeGuide} />
}
