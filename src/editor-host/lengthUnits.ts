// Unités de l'éditeur : longueurs en cm, surfaces en m² (choix de l'utilisateur du 2026-12-05). La mise
// en forme est faite par la fonction unique de `@fabrics/core/units` (M24 bis, U4) ; ici, on garde
// seulement le réglage d'unités de la vue en cm, pour la saisie au clavier (un nombre seul = des cm).
import { useViewer } from '@fabrics/viewer'

interface UnitState {
  unit: 'metric' | 'imperial'
  metricNotation: 'meters' | 'centimeters' | 'millimeters'
  unitExplicit: boolean
}

/**
 * Changement à appliquer au réglage d'unités de Fabrics pour rester en cm, ou `null` s'il y est déjà.
 * Un nombre tapé sans unité est alors lu en cm par Fabrics (`placementTypingLengthOptions`).
 */
export function centimetrePatch(state: UnitState): Partial<UnitState> | null {
  if (state.unit === 'metric' && state.metricNotation === 'centimeters' && state.unitExplicit) return null
  return { unit: 'metric', metricNotation: 'centimeters', unitExplicit: true }
}

let pinned = false

/** Garde le réglage d'unités de la vue en cm. */
export function pinCentimetres(): void {
  if (pinned) return
  pinned = true
  const enforce = (state: UnitState) => {
    const patch = centimetrePatch(state)
    if (patch) useViewer.setState(patch)
  }
  enforce(useViewer.getState())
  // Un réglage relu du navigateur (Fabrics le mémorise) ou changé par une commande revient en cm.
  useViewer.subscribe(enforce)
}
