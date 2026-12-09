/**
 * Murs de Fabrics tracés « face extérieure sur le trait » (correctif du 2026-12-04) : le trait enregistré
 * (`start` → `end`) est alors une face du mur, et son corps est d'un seul côté (`justification` `a` ou
 * `b`). La vue de Fabrics, ses métrés et ses exports lisent un mur à son axe : on décale le trait d'une
 * demi-épaisseur pour la vue (`getWallBodyCenterOffset` du moteur, U5c B7), et on fait l'inverse quand
 * Fabrics réécrit le mur. Fonctions pures, en m.
 */

import { getWallBodyCenterOffset } from '@fabrics/core'

type Vec2 = [number, number]

interface JustifiedWall {
  start: Vec2
  end: Vec2
  thickness?: number
  justification?: 'a' | 'b'
}

function shift(start: Vec2, end: Vec2, offset: number): { start: Vec2; end: Vec2 } {
  const dx = end[0] - start[0]
  const dz = end[1] - start[1]
  const length = Math.hypot(dx, dz)
  if (offset === 0 || length < 1e-12) return { start, end }
  const nx = (-dz / length) * offset
  const nz = (dx / length) * offset
  return { start: [start[0] + nx, start[1] + nz], end: [end[0] + nx, end[1] + nz] }
}

/** Axe du mur (ce que Fabrics affiche et mesure) depuis son trait enregistré. */
export function wallAxisOf(wall: JustifiedWall): { start: Vec2; end: Vec2 } {
  return shift(wall.start, wall.end, getWallBodyCenterOffset(wall))
}

/** Trait à enregistrer pour un mur dont Fabrics a modifié l'axe (inverse de `wallAxisOf`). */
export function wallLineFromAxis(
  axis: { start: Vec2; end: Vec2 },
  wall: Pick<JustifiedWall, 'thickness' | 'justification'>,
): { start: Vec2; end: Vec2 } {
  return shift(axis.start, axis.end, -getWallBodyCenterOffset(wall))
}
