/**
 * Points et angles entre Fabrics (mm, degrés) et la scène Fabrics (m, radians), ADR 0001 point 3.
 * Les longueurs passent par la seule conversion mm ↔ m de Fabrics (`units/format.ts`).
 */
import type { PlanSettings } from '../../types/document'
import { mmToM, mToMm } from '../units/format'

export { mmToM, mToMm }

/** Polyligne Fabrics `[x1, y1, x2, y2, …]` (mm) → points de plan Fabrics `[x, z]` (m). L'axe y
 * de Fabrics (vers le bas de l'écran) est l'axe z de Fabrics (vers le sud, bas de l'écran). */
export function flatToPlanPoints(points: readonly number[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i + 1 < points.length; i += 2) out.push([mmToM(points[i]), mmToM(points[i + 1])])
  return out
}

/** Points de plan Fabrics `[x, z]` (m) → polyligne Fabrics `[x1, y1, …]` (mm). */
export function planPointsToFlat(points: readonly (readonly [number, number])[]): number[] {
  return points.flatMap(([x, z]) => [mToMm(x), mToMm(z)])
}

/** Degrés Fabrics (sens horaire à l'écran) → radians Fabrics (rotation autour de +y, sens
 * trigonométrique vu de dessus). */
export function degreesToSceneRotation(degrees: number): number {
  return degrees === 0 ? 0 : (-degrees * Math.PI) / 180
}

/** Radians Fabrics → degrés Fabrics, arrondis au millionième de degré. */
export function sceneRotationToDegrees(radians: number): number {
  const degrees = Math.round(((-radians * 180) / Math.PI) * 1e6) / 1e6
  return degrees === 0 ? 0 : degrees
}

type TakeoffThresholds = NonNullable<NonNullable<PlanSettings['takeoff']>['thresholds']>

function mapThresholds(thresholds: TakeoffThresholds | undefined, convert: (value: number) => number): TakeoffThresholds | undefined {
  if (!thresholds) return undefined
  const out: TakeoffThresholds = {}
  for (const [category, value] of Object.entries(thresholds) as [keyof TakeoffThresholds, number | undefined][]) {
    if (typeof value === 'number') out[category] = convert(value)
  }
  return out
}

/** Seuils de déduction du métré (M21 21.2) : mm² dans le plan, m² dans la scène (D79). */
export function takeoffToScene(takeoff: NonNullable<PlanSettings['takeoff']>): NonNullable<PlanSettings['takeoff']> {
  return { ...takeoff, thresholds: mapThresholds(takeoff.thresholds, (mm2) => mm2 / 1e6) }
}

/** Chaînes de cotes (M24 ter C1) : décalages en mm dans le plan → m dans la scène. */
export function dimensionChainsToScene(chains: NonNullable<PlanSettings['dimensionChains']>): NonNullable<PlanSettings['dimensionChains']> {
  return chains.offsets ? { ...chains, offsets: Object.fromEntries(Object.entries(chains.offsets).map(([k, mm]) => [k, mm / 1000])) } : chains
}

/** Chaînes de cotes : décalages en m dans la scène → mm entiers dans le plan. */
export function dimensionChainsFromScene(chains: NonNullable<PlanSettings['dimensionChains']>): NonNullable<PlanSettings['dimensionChains']> {
  return chains.offsets ? { ...chains, offsets: Object.fromEntries(Object.entries(chains.offsets).map(([k, m]) => [k, Math.round(m * 1000)])) } : chains
}

/** Seuils de déduction du métré : m² dans la scène → mm² entiers dans le plan. */
export function takeoffFromScene(takeoff: NonNullable<PlanSettings['takeoff']>): NonNullable<PlanSettings['takeoff']> {
  return { ...takeoff, thresholds: mapThresholds(takeoff.thresholds, (m2) => Math.round(m2 * 1e6)) }
}

/**
 * Nord du plan (M24 bis, U5a, B6) : une seule valeur, `site.northRotation` (radians, sens horaire depuis
 * le haut du plan). La lecture du plan la donne en degrés entiers ou décimaux, de 0 à moins de 360.
 */
export function northAngleOfRotation(radians: number): number {
  const degrees = Math.round(((radians * 180) / Math.PI) * 1e9) / 1e9
  const normalized = ((degrees % 360) + 360) % 360
  return normalized === 0 ? 0 : normalized
}

/** Degrés (sens horaire) → `site.northRotation` en radians ; `0` → absent. */
export function northRotationOfAngle(degrees: number): number | undefined {
  return degrees === 0 ? undefined : (degrees * Math.PI) / 180
}
