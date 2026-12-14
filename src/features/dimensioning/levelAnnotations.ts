import type { CanvasElement, FabricsDocument, WallElement } from '../../types/document'
import { computeBuildingMeasurements } from '../measurements/measurements'
import { roomAreaModeOf } from '../measurements/roomArea'
import { collectStairVoids } from '../stairs/voids'
import { clientDimensions, DEFAULT_CLIENT_OPTIONS } from './clientDimensions'
import { executionDimensions, type ExecutionLabels } from './executionDimensions'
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
  })
  return { ...execution, obstacles }
}
