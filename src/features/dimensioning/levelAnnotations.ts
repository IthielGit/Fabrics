import type { CanvasElement, FabricsDocument, WallElement } from '../../types/document'
import { computeBuildingMeasurements } from '../measurements/measurements'
import { roomAreaModeOf } from '../measurements/roomArea'
import { collectStairVoids } from '../stairs/voids'
import { clientDimensions, DEFAULT_CLIENT_OPTIONS } from './clientDimensions'
import { DEFAULT_EXECUTION_OPTIONS, executionDimensions, type ExecutionLabels } from './executionDimensions'
import { OUTWARD, placedFacadeChains, type PlacedChain } from './facadeChains'
import type { AutoAnnotations, DimensioningMode } from './types'

const EMPTY: AutoAnnotations = { dimensions: [], labels: [] }

/** Emprise de chaque tronçon de mur visible (axe élargi de la demi-épaisseur), pour que les étiquettes l'évitent. */
export function wallObstacles(elements: readonly CanvasElement[]): NonNullable<AutoAnnotations['obstacles']> {
  const boxes: NonNullable<AutoAnnotations['obstacles']> = []
  for (const wall of elements) {
    if (wall.type !== 'wall' || wall.hidden) continue
    const { points, thickness } = wall as WallElement
    const half = thickness / 2
    for (let i = 0; i + 3 < points.length; i += 2) {
      const [ax, ay, bx, by] = points.slice(i, i + 4)
      boxes.push({ minX: Math.min(ax, bx) - half, minY: Math.min(ay, by) - half, maxX: Math.max(ax, bx) + half, maxY: Math.max(ay, by) + half })
    }
  }
  return boxes
}

/**
 * Cotes automatiques d'un niveau selon le réglage « Cotation ». Les quantités viennent des métrés du
 * bâtiment (`computeBuildingMeasurements`), les repères aussi : un seul calcul pour tout.
 * Les axes de construction (sans niveau) servent à la chaîne 2 des façades.
 */
export function levelAnnotations(
  document: Pick<FabricsDocument, 'elements' | 'levels'> & Partial<Pick<FabricsDocument, 'plan'>>,
  levelId: string,
  mode: DimensioningMode,
  labels: ExecutionLabels,
): AutoAnnotations {
  if (mode === 'none') return EMPTY
  const levels = [...(document.levels ?? [])].sort((a, b) => a.elevation - b.elevation)
  const index = levels.findIndex((level) => level.id === levelId)
  if (index < 0) return EMPTY
  const building = computeBuildingMeasurements(document)
  const entry = building.levels.find((l) => l.level.id === levelId)
  if (!entry) return EMPTY
  const own = document.elements.filter((el) => el.levelId === levelId)
  const obstacles = wallObstacles(own)
  const areaMode = roomAreaModeOf(document.plan)
  if (mode === 'client') {
    return { ...clientDimensions(own, entry.measurements.rooms, labels, { ...DEFAULT_CLIENT_OPTIONS, areaMode }), obstacles }
  }
  const axes = document.elements.filter((el) => el.type === 'axis' && el.levelId === undefined)
  const execution = executionDimensions([...own, ...axes], {
    level: levels[index],
    levelAbove: levels[index + 1],
    measurements: entry.measurements,
    voids: collectStairVoids(document.elements, document.levels).filter((v) => v.levelId === levelId),
    labels,
    areaMode,
    chains: document.plan?.dimensionChains,
  })
  return { ...execution, obstacles }
}
/** Poignée d'une chaîne de cotes (M24 ter C1) : point du plan (mm) au départ de la ligne, et sens vers l'extérieur. */
export interface ChainHandle {
  chain: PlacedChain
  x: number
  y: number
  /** Vecteur unitaire vers l'extérieur de la façade (plan, y vers le bas). */
  outward: { x: number; y: number }
}

/** Distance entre le début d'une chaîne et sa poignée, en mm. */
const HANDLE_GAP = 350

/**
 * Chaînes de cotes Exécution d'un niveau, avec la poignée qui sert à les déplacer à la main sur le plan
 * (M24 ter C1). Mêmes chaînes et mêmes positions que `levelAnnotations` en Exécution.
 */
export function levelChainHandles(
  document: Pick<FabricsDocument, 'elements' | 'levels'> & Partial<Pick<FabricsDocument, 'plan'>>,
  levelId: string,
): ChainHandle[] {
  const own = document.elements.filter((el) => el.levelId === levelId)
  const axes = document.elements.filter((el) => el.type === 'axis' && el.levelId === undefined)
  const visible = [...own, ...axes].filter((el) => !el.hidden)
  return placedFacadeChains(visible, DEFAULT_EXECUTION_OPTIONS, document.plan?.dimensionChains).map(({ chain }) => {
    const line = chain.edge + OUTWARD[chain.side] * chain.distance
    const u = chain.u0 - HANDLE_GAP
    const horizontalSide = chain.side === 'top' || chain.side === 'bottom'
    return {
      chain,
      x: horizontalSide ? u : line,
      y: horizontalSide ? line : u,
      outward: horizontalSide ? { x: 0, y: OUTWARD[chain.side] } : { x: OUTWARD[chain.side], y: 0 },
    }
  })
}

/**
 * Nouveau réglage des chaînes après un déplacement à la main de `delta` mm vers l'extérieur (arrondi au
 * centimètre). Un décalage revenu à zéro est retiré ; `reset` remet la chaîne à sa place.
 */
export function withChainOffset(
  chains: NonNullable<NonNullable<FabricsDocument['plan']>['dimensionChains']> | undefined,
  key: string,
  delta: number | 'reset',
): NonNullable<NonNullable<FabricsDocument['plan']>['dimensionChains']> {
  const offsets = { ...(chains?.offsets ?? {}) }
  const next = delta === 'reset' ? 0 : Math.round(((offsets[key] ?? 0) + delta) / 10) * 10
  if (next === 0) delete offsets[key]
  else offsets[key] = next
  const rest = { ...(chains ?? {}) }
  delete rest.offsets
  return Object.keys(offsets).length > 0 ? { ...rest, offsets } : rest
}
