// Quart de tour d'un objet posé (meuble, sanitaire, équipement…) depuis la barre d'actions de la
// sélection, en 2D comme en 3D. Fonction pure : renvoie le changement à appliquer, ou `null` quand
// l'objet n'a pas d'orientation libre (pas de champ `rotation`, ou objet accroché à un mur, dont
// l'orientation suit le mur).

/** Un quart de tour, en radians. */
export const QUARTER_TURN = Math.PI / 2

/** Ramène un angle dans ]-π, π] ; un angle à un cheveu d'un huitième de tour y est calé exactement. */
function normalizeAngle(angle: number): number {
  let a = angle % (2 * Math.PI)
  if (a <= -Math.PI) a += 2 * Math.PI
  if (a > Math.PI) a -= 2 * Math.PI
  const eighth = Math.PI / 4
  const snapped = Math.round(a / eighth) * eighth
  return Math.abs(a - snapped) < 1e-9 ? snapped : a
}

type RotatableShape = {
  rotation?: unknown
  wallId?: unknown
  asset?: { attachTo?: unknown }
}

/**
 * Changement à appliquer pour tourner `node` de `delta` radians autour de la verticale, ou `null`
 * si l'objet ne se tourne pas librement.
 */
export function yawRotationPatch(node: object, delta: number): { rotation: number | [number, number, number] } | null {
  const shape = node as RotatableShape
  // Accroché à un mur : son orientation vient du mur (un demi-tour le mettrait dans le mur).
  if (typeof shape.wallId === 'string' && shape.wallId.length > 0) return null
  const attachTo = shape.asset?.attachTo
  if (attachTo === 'wall' || attachTo === 'wall-side') return null
  const rotation = shape.rotation
  if (typeof rotation === 'number' && Number.isFinite(rotation)) {
    return { rotation: normalizeAngle(rotation + delta) }
  }
  if (
    Array.isArray(rotation) &&
    rotation.length === 3 &&
    rotation.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    const [x, y, z] = rotation as [number, number, number]
    return { rotation: [x, normalizeAngle(y + delta), z] }
  }
  return null
}
