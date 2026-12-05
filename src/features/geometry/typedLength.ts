import { cmToMm } from '../units/format'
import type { Point } from './viewport'

/** Une longueur tapée au clavier pendant un tracé : des chiffres et une virgule (en cm). */
export function isTypedLengthKey(key: string): boolean {
  return /^[\d,.]$/.test(key)
}

/** Texte tapé (cm, virgule ou point) → longueur en mm ; `null` s'il n'est pas un nombre positif. */
export function typedCmToMm(typed: string): number | null {
  if (!/^(\d+(?:[.,]\d*)?|[.,]\d+)$/.test(typed)) return null
  const mm = cmToMm(Number(typed.replace(',', '.')))
  return Number.isFinite(mm) && mm > 0 ? mm : null
}

/**
 * Point placé à la longueur tapée (en cm) depuis `from`, dans la direction du curseur.
 * Renvoie `null` si la saisie n'est pas un nombre positif ou si le curseur est sur `from`
 * (pas de direction).
 */
export function pointAtTypedLength(from: Point, cursor: Point, typed: string): Point | null {
  const length = typedCmToMm(typed)
  if (length === null) return null
  const dx = cursor.x - from.x
  const dy = cursor.y - from.y
  const distance = Math.hypot(dx, dy)
  if (distance < 1e-6) return null
  return { x: from.x + (dx / distance) * length, y: from.y + (dy / distance) * length }
}
