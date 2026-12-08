import { DEFAULT_LEVEL_HEIGHT } from '@fabrics/core/defaults'
import type { CanvasElement, Level } from '../../types/document'

/** Hauteur d'étage par défaut, en mm : celle du moteur, seule valeur (2,80 m, U5c B7). */
export const LEVEL_HEIGHT_MM = Math.round(DEFAULT_LEVEL_HEIGHT * 1000)
/** Épaisseur de la dalle structurelle d'un niveau (métrés, M21), en mm. */
export const LEVEL_SLAB_THICKNESS = 200

export function createLevel(
  name: string,
  elevation: number,
  height: number = LEVEL_HEIGHT_MM,
  slabThickness: number = LEVEL_SLAB_THICKNESS,
): Level {
  return { id: crypto.randomUUID(), name, elevation, height, slabThickness }
}

/** Niveaux triés par altitude croissante (à altitude égale, l'ordre d'origine est gardé). */
export function sortLevels(levels: readonly Level[]): Level[] {
  return [...levels].sort((a, b) => a.elevation - b.elevation)
}

/**
 * Vrai pour les éléments communs à tous les niveaux (axes de construction, lignes de coupe) : ils ne reçoivent
 * jamais de `levelId`, ni à la création ni au collage.
 */
export function isLevelIndependent(element: CanvasElement): boolean {
  return element.type === 'axis' || element.type === 'section'
}

/** Éléments visibles sur un niveau : ceux de ce niveau et ceux communs à tous les niveaux. */
export function elementsOnLevel(
  elements: readonly CanvasElement[],
  levelId: string,
): CanvasElement[] {
  return elements.filter((el) => el.levelId === undefined || el.levelId === levelId)
}

/** Éléments qui appartiennent en propre à un niveau (hors éléments communs). */
export function elementsOfLevel(
  elements: readonly CanvasElement[],
  levelId: string,
): CanvasElement[] {
  return elements.filter((el) => el.levelId === levelId)
}

/** Niveau juste en dessous de `levelId` (niveau de référence), s'il existe. */
export function levelBelow(levels: readonly Level[], levelId: string): Level | undefined {
  const index = levels.findIndex((l) => l.id === levelId)
  return index > 0 ? levels[index - 1] : undefined
}

/** Niveau juste au-dessus de `levelId`, s'il existe. */
export function levelAbove(levels: readonly Level[], levelId: string): Level | undefined {
  const index = levels.findIndex((l) => l.id === levelId)
  return index >= 0 && index + 1 < levels.length ? levels[index + 1] : undefined
}

/**
 * Niveau à afficher après un changement du document : le niveau actif s'il existe encore,
 * sinon le plus bas ; `null` pour un document sans niveaux (visuel).
 */
export function validActiveLevelId(
  levels: readonly Level[] | undefined,
  current: string | null,
): string | null {
  if (!levels || levels.length === 0) return null
  return levels.some((l) => l.id === current) ? current : levels[0].id
}
