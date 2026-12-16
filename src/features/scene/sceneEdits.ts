/**
 * Modifications d'un plan écrites directement dans sa scène (M24 bis, U5a ; D88). La scène est la seule
 * chose qu'on écrit : réglages du plan, corrections proposées par les contrôles. Fonctions pures : elles
 * rendent une nouvelle scène (la même si rien ne change) ; l'éditeur l'envoie avec `pushPlanScene`.
 * Entrées en mm (unités de la lecture du plan), scène en m.
 */
import type { PlanSettings, WallMaterial } from '../../types/document'
import { deepEqual } from './deepEqual'
import { BUILDING_ID, type FabricsNodeMeta, type PlanScene, type SceneNodeData } from './sceneTypes'
import { dimensionChainsToScene, flatToPlanPoints, mmToM, northRotationOfAngle, takeoffToScene } from './units'
import { wallAxisOf, wallLineFromAxis } from './view/wallJustification'

type Vec2 = [number, number]

function metaOf(node: SceneNodeData): FabricsNodeMeta | undefined {
  return node.metadata?.fabrics as FabricsNodeMeta | undefined
}

/** Identifiant de l'élément du plan que montre ce nœud (le même que la lecture du plan). */
function elementIdOf(node: SceneNodeData): string {
  return metaOf(node)?.id ?? node.id
}

function withNodes(scene: PlanScene, changed: Record<string, SceneNodeData>): PlanScene {
  if (Object.keys(changed).length === 0) return scene
  return { ...scene, nodes: { ...scene.nodes, ...changed } }
}

/** Réglages du plan en m, comme ils sont rangés sur le nœud bâtiment (`metadata.fabrics.plan`). */
function planSettingsToScene(patch: Partial<PlanSettings>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...patch }
  if (patch.gridSize !== undefined) out.gridSize = mmToM(patch.gridSize)
  if (patch.defaultWallThickness !== undefined) out.defaultWallThickness = mmToM(patch.defaultWallThickness)
  if (patch.defaultWallHeight !== undefined) out.defaultWallHeight = mmToM(patch.defaultWallHeight)
  if (patch.takeoff !== undefined) out.takeoff = takeoffToScene(patch.takeoff)
  if (patch.dimensionChains !== undefined) out.dimensionChains = dimensionChainsToScene(patch.dimensionChains)
  return out
}

/** Change des réglages du plan (règles de métré, jeu de feuilles, nord…). Sans réglages : inchangé. */
export function withPlanSettings(scene: PlanScene, patch: Partial<PlanSettings>): PlanScene {
  const building = scene.nodes[BUILDING_ID]
  const settings = building?.metadata?.fabrics as { plan?: Record<string, unknown> } | undefined
  if (!building || !settings?.plan) return scene
  const { northAngle, ...rest } = patch
  const changed: Record<string, SceneNodeData> = {}
  const plan = { ...settings.plan, ...planSettingsToScene(rest) }
  // Réglage retiré (filigrane, M24 sexies) : la clé disparaît de la scène.
  for (const key of Object.keys(rest) as (keyof typeof rest)[]) if (rest[key] === undefined) delete plan[key]
  // Nord : rangé sur le site, seule source (B6) ; l'ancien réglage du plan est retiré.
  if (northAngle !== undefined) delete plan.northAngle
  if (!deepEqual(plan, settings.plan)) {
    changed[BUILDING_ID] = { ...building, metadata: { ...building.metadata, fabrics: { ...settings, plan } } }
  }
  const site = Object.values(scene.nodes).find((node) => node.type === 'site')
  if (northAngle !== undefined && site) {
    const rotation = northRotationOfAngle(northAngle)
    if (site.northRotation !== rotation) {
      const next: SceneNodeData = { ...site }
      if (rotation === undefined) delete next.northRotation
      else next.northRotation = rotation
      changed[site.id] = next
    }
  }
  return withNodes(scene, changed)
}

/**
 * Déplace le sommet `pointIndex` d'un mur (correction d'un jour ou d'un chevauchement entre murs) à
 * `to` (mm, sur l'axe du mur). Un mur tracé face sur le trait garde sa justification.
 */
export function withWallPointMoved(scene: PlanScene, wallId: string, pointIndex: number, to: { x: number; y: number }): PlanScene {
  const target: Vec2 = [mmToM(to.x), mmToM(to.y)]
  const changed: Record<string, SceneNodeData> = {}
  for (const node of Object.values(scene.nodes)) {
    if (node.type !== 'wall' || elementIdOf(node) !== wallId || metaOf(node)?.degenerate) continue
    const segment = metaOf(node)?.segment ?? 0
    const end = segment === pointIndex ? 'start' : segment + 1 === pointIndex ? 'end' : null
    if (!end) continue
    const wall = node as SceneNodeData & { start: Vec2; end: Vec2; thickness?: number; justification?: 'a' | 'b' }
    const axis = wallAxisOf(wall)
    const moved = { ...axis, [end]: target }
    const line = wall.justification === undefined ? moved : wallLineFromAxis(moved, wall)
    changed[node.id] = { ...node, start: line.start, end: line.end }
  }
  return withNodes(scene, changed)
}

/** Matériau de la couche porteuse d'une composition d'une couche, pour un mur dessiné dans l'éditeur. */
const LAYER_MATERIAL: Record<WallMaterial, string> = {
  brick: 'brick',
  masonry: 'cmu',
  concrete: 'concrete',
  wood: 'wood',
  plasterboard: 'gypsum',
  insulation: 'insulation',
}

/**
 * Donne un matériau à plusieurs murs d'un coup (« Tout corriger… » des Contrôles, M24 ter B2). Un mur venu
 * de Fabrics reçoit le matériau dans ses propriétés ; un mur dessiné dans l'éditeur, sans composition,
 * reçoit une composition d'une seule couche porteuse de ce matériau, à sa propre épaisseur (rien ne
 * bouge sur le plan ni dans les surfaces). Un mur qui a déjà une composition n'est pas touché.
 */
export function withWallsMaterial(scene: PlanScene, wallIds: readonly string[], material: WallMaterial): PlanScene {
  const ids = new Set(wallIds)
  const changed: Record<string, SceneNodeData> = {}
  for (const node of Object.values(scene.nodes)) {
    if (node.type !== 'wall' || !ids.has(elementIdOf(node))) continue
    const meta = metaOf(node)
    if (meta) {
      const props = (meta.props ?? {}) as Record<string, unknown>
      if (props.material === material) continue
      changed[node.id] = { ...node, metadata: { ...node.metadata, fabrics: { ...meta, props: { ...props, material } } } }
      continue
    }
    if ((node.assembly as { layers?: unknown[] } | undefined)?.layers?.length) continue
    const thickness = typeof node.thickness === 'number' ? node.thickness : 0.1
    changed[node.id] = {
      ...node,
      assembly: {
        layers: [{ id: 'framing', role: 'structure', core: true, material: LAYER_MATERIAL[material], thickness }],
        face: 'exterior',
      },
    }
  }
  return withNodes(scene, changed)
}

/**
 * Nouveau contour d'une pièce (« Ajuster aux murs », mm). Une pièce qui suivait ses murs s'en détache,
 * sinon son contour serait recalculé et la correction resterait sans effet (correctif du 2026-12-04).
 */
export function withRoomOutline(scene: PlanScene, roomId: string, points: readonly number[]): PlanScene {
  const changed: Record<string, SceneNodeData> = {}
  for (const node of Object.values(scene.nodes)) {
    if (node.type !== 'zone' || elementIdOf(node) !== roomId) continue
    const next: SceneNodeData = { ...node, polygon: flatToPlanPoints(points) }
    if (node.autoFromWalls === true) next.autoFromWalls = false
    changed[node.id] = next
  }
  return withNodes(scene, changed)
}
