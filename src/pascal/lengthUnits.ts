// Unités de l'éditeur de Pascal : longueurs en cm (une décimale au besoin, `280`, `280,5`), surfaces
// en m² à 2 décimales, partout (étiquettes, cotes, panneaux, saisie au clavier). Choix de
// l'utilisateur du 2026-12-05 (avant : mm entiers, M19 B1). Pascal stocke en mètres (D79) ; seule
// sa notation d'affichage est réglée ici.
import { configureMeasurementDisplay } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'

interface UnitState {
  unit: 'metric' | 'imperial'
  metricNotation: 'meters' | 'centimeters' | 'millimeters'
  unitExplicit: boolean
}

/**
 * Changement à appliquer au réglage d'unités de Pascal pour rester en cm, ou `null` s'il y est déjà.
 * Un nombre tapé sans unité est alors lu en cm par Pascal (`placementTypingLengthOptions`).
 */
export function centimetrePatch(state: UnitState): Partial<UnitState> | null {
  if (state.unit === 'metric' && state.metricNotation === 'centimeters' && state.unitExplicit) return null
  return { unit: 'metric', metricNotation: 'centimeters', unitExplicit: true }
}

let pinned = false

/** Verrouille Pascal en cm : réglages par défaut du moteur et réglage d'unités de la vue. */
export function pinCentimetres(): void {
  if (pinned) return
  pinned = true
  // Formatage par défaut (étiquettes sans notation explicite) et menu d'unités masqué.
  configureMeasurementDisplay({ metricNotation: 'centimeters', areaFractionDigits: 2, locked: true })
  const enforce = (state: UnitState) => {
    const patch = centimetrePatch(state)
    if (patch) useViewer.setState(patch)
  }
  enforce(useViewer.getState())
  // Un réglage relu du navigateur (Pascal le mémorise) ou changé par une commande revient en cm.
  useViewer.subscribe(enforce)
}
