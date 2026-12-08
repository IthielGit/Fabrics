import type { DimensioningMode } from './types'

/**
 * Le réglage « Cotation » de Fabrics (Aucune, Client, Technique) piloté sur le plan de Pascal
 * (correction du 2026-11-30 : le sélecteur ne changeait rien, le plan de Pascal dessine les cotes).
 *
 * Le plan de Pascal ne montre ses cotes automatiques qu'en mode « Expert » ; en mode « Par défaut »,
 * il les cache toujours. Affichage → Dimensions (`showDimensions`) les coupe dans les deux modes.
 */
export type PascalFloorplanMode = 'default' | 'expert'

/**
 * Détail des cotes automatiques de Pascal (ajout Fabrics du 2026-12-04) : `complete` dessine toutes
 * les chaînes (baies, cloisons, poteaux, décrochements) ; `overall` seulement les cotes totales du
 * bâtiment et une cote par mur intérieur. Le plan Client était trop détaillé.
 */
export type PascalDimensionDetail = 'complete' | 'overall'

export interface PascalDimensionState {
  mode: PascalFloorplanMode
  showDimensions: boolean
  dimensionDetail: PascalDimensionDetail
  visibility: { automaticDimensions: boolean; openingMarks: boolean; structuralGrids: boolean }
}

/**
 * Réglages du plan de l'éditeur pour une cotation de Fabrics. « Aucune » coupe seulement les cotes : le
 * mode du plan reste celui choisi (les outils du mode Expert restent disponibles). Depuis M24 bis U6 (A3),
 * l'éditeur ne dessine plus ses propres cotes automatiques ni ses repères d'ouvertures : c'est le moteur
 * de Fabrics (`PlanDimensionsLayer.tsx`) qui les dessine sur le plan, comme sur les feuilles.
 */
export function pascalDimensionsFor(mode: DimensioningMode, current: PascalDimensionState): PascalDimensionState {
  const own = { automaticDimensions: false, openingMarks: false }
  if (mode === 'none') return { ...current, showDimensions: false, visibility: { ...current.visibility, ...own } }
  const technical = mode === 'execution'
  return {
    mode: 'expert',
    showDimensions: true,
    dimensionDetail: technical ? 'complete' : 'overall',
    visibility: { ...own, structuralGrids: technical },
  }
}

/**
 * Cotation de Fabrics qui décrit ce que montre le plan de l'éditeur (le sélecteur suit le plan) :
 * « Aucune » quand Affichage → Dimensions est coupé ou hors mode Expert, sinon la cotation choisie
 * (Client si aucune ne l'était).
 */
export function dimensioningFromPascal(state: PascalDimensionState, current: DimensioningMode = 'client'): DimensioningMode {
  if (!state.showDimensions || state.mode !== 'expert') return 'none'
  return current === 'none' ? 'client' : current
}

/** Vrai si les deux états montrent la même chose (rien à changer). */
export function samePascalDimensions(a: PascalDimensionState, b: PascalDimensionState): boolean {
  return (
    a.mode === b.mode &&
    a.showDimensions === b.showDimensions &&
    a.dimensionDetail === b.dimensionDetail &&
    a.visibility.automaticDimensions === b.visibility.automaticDimensions &&
    a.visibility.openingMarks === b.visibility.openingMarks &&
    a.visibility.structuralGrids === b.visibility.structuralGrids
  )
}

/**
 * Cotation à l'ouverture d'un plan : Client (demande de l'utilisateur du 2026-12-04), quel que soit le
 * choix fait la fois précédente. Technique et Aucune restent dans le sélecteur de la barre du haut.
 */
export const DEFAULT_PLAN_DIMENSIONING: DimensioningMode = 'client'
