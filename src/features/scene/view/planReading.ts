/**
 * Lecture du plan (M24 bis U5f, D88) : la scène (m) lue en `FabricsDocument` (mm) pour les métrés, le
 * DQE, les cotes, les exports et les vues. Fonction pure, **à sens unique** : on écrit dans la scène,
 * jamais dans cette lecture, qui n'est jamais enregistrée. Seule fonction qui lit un plan ainsi ; garde :
 * `src/architecture.test.ts` (« lecture du plan à sens unique »).
 *
 * Un plan converti par l'ancien chemin retour (`fabricsToScene`, retiré avec l'éditeur Konva des plans
 * en U6) puis relu redonne le même document, au millionième de mm près.
 */
import { type AnyNode, type AnyNodeId, DEFAULT_WALL_THICKNESS, getLevelElevations, LEGACY_LEVEL_HEIGHT } from '@fabrics/core'
import type {
  CanvasElement,
  FabricsDocument,
  Level,
  OpeningElement,
  PlanSettings,
  WallElement,
  WallLayer,
  WallMaterial,
} from '../../../types/document'
import { dimensionOffset, furnitureCorner, roundMm } from '../migrate/geometry'
import { LENGTH_FIELDS, lengthsToMillimetres } from '../migrate/lengthFields'
import { FABRICS_NODE_PREFIX } from '../nodes/fabricsNodes'
import { roofFromScene, stairFromScene } from '../migrate/roofStairNodes'
import { sceneDisplayName } from './sceneDisplayName'
import { sceneQuantitiesOf } from './sceneQuantities'
import { nativeRoofElements } from './nativeRoofs'
import { roomClearOutlines } from './roomClearFloor'
import { BUILDING_ID, type FabricsNodeMeta, type PlanScene, type SceneNodeData } from '../sceneTypes'
import { dimensionChainsFromScene, mToMm, northAngleOfRotation, sceneRotationToDegrees, planPointsToFlat, takeoffFromScene } from '../units'
import { levelNodeOf } from '../sceneLevels'
import { wallAxisOf } from './wallJustification'

type Vec2 = [number, number]
type Vec3 = [number, number, number]

const FABRICS_KINDS = new Set(Object.keys(FABRICS_NODE_PREFIX))

function metaOf(node: SceneNodeData | undefined): FabricsNodeMeta | undefined {
  return node?.metadata?.fabrics as FabricsNodeMeta | undefined
}

/**
 * Nœuds natifs de Fabrics (dessinés avec ses outils, M19 B2) lus comme éléments Fabrics : murs, portes,
 * fenêtres et pièces. Sans `metadata.fabrics`, ils prennent l'identifiant du nœud et se rangent après
 * les éléments venus de Fabrics, dans l'ordre de la scène. Toitures, escaliers, dalles… natifs : pas
 * encore lus (voir `docs/phases/M19-report.md`).
 */
export function isNativeElementNode(node: SceneNodeData): boolean {
  if (metaOf(node)) return false
  if (node.type === 'wall' || node.type === 'door' || node.type === 'window') return true
  return node.type === 'zone' && node.spaceRole === 'room'
}

/**
 * Noms par défaut que Fabrics écrit en anglais dans son code (« Wall 1 », « Door 2 »…). Pour un nœud
 * natif, ils sont laissés vides : les noms automatiques de Fabrics (« Mur 1 ») les remplacent.
 */
const FABRICS_DEFAULT_NAME = /^(Wall|Door|Window|Room|Zone|Level) \d+$/
/** Nom par défaut d'une pièce dans la scène (« Room 2 », « Zone 1 ») ou nom vide : pas choisi par l'utilisateur. */
const DEFAULT_ROOM_NAME = /^\s*((Room|Zone)( \d+)?)?\s*$/

export function nativeElementName(node: SceneNodeData): string {
  const name = node.name ?? ''
  // M24 quater A1 (UX-01) : une pièce garde son nom par défaut traduit (« Room 2 » → « Pièce 2 »), celui que
  // le plan affiche ; les métrés, exports et le DQE montrent ainsi le même nom que le plan.
  if (node.type === 'zone') return sceneDisplayName(name)
  // Autres noms anglais de Fabrics (pièces de son catalogue : « Bedroom 2 ») : en français (M19 B7).
  return FABRICS_DEFAULT_NAME.test(name) ? '' : sceneDisplayName(name)
}

/** Couches du corps d'un mur (composition de Fabrics, m) en mm ; rien si le mur n'a pas de composition. */
function wallLayersOf(node: SceneNodeData): { layers?: WallLayer[] } {
  const assembly = node.assembly as { layers?: { id: string; role: string; material?: string; thickness: number }[] } | undefined
  if (!assembly?.layers?.length) return {}
  return {
    layers: assembly.layers.map((layer) =>
      defined({ id: layer.id, role: layer.role, material: layer.material, thickness: mToMm(layer.thickness) }) as WallLayer,
    ),
  }
}

/**
 * Matériau de coupe d'un mur d'après sa composition de Fabrics (M20 20.1a) : celui de sa couche porteuse
 * (`core`, sinon la première couche `structure`). Sur les plans, un mur coupé avec un matériau est
 * hachuré selon ce matériau ; sans composition ou matériau reconnu : rien (noir plein, D20-2).
 */
/** Porteur ou cloison d'un mur (M24 ter, C2) : la valeur du premier tronçon qui la donne ; rien sinon. */
export function loadBearingOf(segments: readonly object[]): { loadBearing?: boolean } {
  const stated = segments.map((s) => (s as { loadBearing?: unknown }).loadBearing).find((v) => typeof v === 'boolean')
  return typeof stated === 'boolean' ? { loadBearing: stated } : {}
}

export function wallMaterialOfAssembly(assembly: unknown): { material?: WallMaterial } {
  const layers = (assembly as { layers?: { role?: string; core?: boolean; material?: string }[] } | undefined)?.layers ?? []
  const core = layers.find((l) => l.core) ?? layers.find((l) => l.role === 'structure')
  const kind = core?.material?.toLowerCase() ?? ''
  if (/brick|brique/.test(kind)) return { material: 'brick' }
  if (/concrete|b[eé]ton/.test(kind)) return { material: 'concrete' }
  if (/cmu|block|bloc|parpaing|stone|pierre|masonry/.test(kind)) return { material: 'masonry' }
  if (/wood|timber|stud|clt|bois/.test(kind)) return { material: 'wood' }
  return {}
}

/** Rang des éléments natifs : après tous ceux de Fabrics (dont le rang est leur place dans le plan). */
const NATIVE_ORDER_BASE = 1_000_000

/** Couleurs par défaut d'un mur et d'une pièce dessinés dans Fabrics (celles des outils de Fabrics). */
const NATIVE_WALL_FILL = '#475569'
const NATIVE_ROOM_PROPS = { fill: 'rgba(99, 102, 241, 0.18)', showLabel: true }

const NATIVE_SLAB_THICKNESS_MM = 200

/** Copie sans les clés `undefined`. */
function defined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

/** Nord du plan en degrés : `site.northRotation`, sinon l'ancien `plan.northAngle` (scènes d'avant U5a). */
function northAngleOf(scene: PlanScene, legacy: number | undefined): number {
  const site = Object.values(scene.nodes).find((node) => node.type === 'site')
  const rotation = site?.northRotation
  return typeof rotation === 'number' ? northAngleOfRotation(rotation) : (legacy ?? 0)
}

export function readPlan(scene: PlanScene): FabricsDocument {
  const { nodes } = scene
  const building = nodes[BUILDING_ID]
  const settings = (building?.metadata?.fabrics ?? {}) as {
    version: 4
    unit: 'px' | 'mm'
    page: { width: number; height: number; background: string }
    plan?: PlanSettings
    levelsAbsent?: true
  }

  // --- Niveaux ---
  // Un niveau ajouté dans Fabrics (sans `metadata.fabrics`) se place selon son numéro de niveau.
  const levelNodes = Object.values(nodes)
    .filter((n) => n.type === 'level' && !(metaOf(n) as { synthetic?: boolean } | undefined)?.synthetic)
    .sort((a, b) => {
      const ma = metaOf(a)
      const mb = metaOf(b)
      if (ma && mb) return ma.order - mb.order
      return ((a.level as number | undefined) ?? 0) - ((b.level as number | undefined) ?? 0) || (ma ? -1 : mb ? 1 : 0)
    })
  const levels: Level[] = []
  const levelHeights = new Map<string, number>()
  // Altitudes et hauteurs : celles du cœur, comme la 3D et le sélecteur de niveaux (M24 bis, A4).
  const elevations = getLevelElevations(nodes as unknown as Record<AnyNodeId, AnyNode>)
  for (const node of levelNodes) {
    const meta = metaOf(node) as (FabricsNodeMeta & { slabThickness: number }) | undefined
    const stacked = elevations.get(node.id)
    const height = mToMm(stacked?.height ?? (node.height as number | undefined) ?? LEGACY_LEVEL_HEIGHT)
    const elevation = roundMm(mToMm(stacked?.baseY ?? 0))
    const slabThickness = meta ? mToMm(meta.slabThickness) : NATIVE_SLAB_THICKNESS_MM
    levels.push({ id: meta?.id ?? node.id, name: meta ? (node.name ?? '') : nativeElementName(node), elevation, height, slabThickness })
    levelHeights.set(node.id, height)
  }

  /** Niveau Fabrics d'un nœud : celui de son niveau ancêtre, sauf indication contraire. */
  const levelIdOf = (node: SceneNodeData): string | undefined => {
    const meta = metaOf(node)
    if (meta?.levelId !== undefined) return meta.levelId ?? undefined
    const level = levelNodeOf(node, nodes)
    return level ? (metaOf(level)?.id ?? level.id) : undefined
  }

  /** Propriétés Fabrics d'un nœud : les siennes, ou celles déduites d'un nœud natif de Fabrics. */
  let nativeRank = 0
  const nativeMeta = (node: SceneNodeData): FabricsNodeMeta => {
    const order = NATIVE_ORDER_BASE + nativeRank++
    if (node.type === 'wall') return { id: node.id, order, segment: 0, props: { fill: NATIVE_WALL_FILL } }
    if (node.type === 'zone') return { id: node.id, order, props: { ...NATIVE_ROOM_PROPS } }
    return { id: node.id, order, props: { kind: node.type } }
  }

  /** Champs communs d'un élément. */
  const baseOf = (node: SceneNodeData, meta: FabricsNodeMeta) =>
    defined({
      id: meta.id,
      name: metaOf(node) ? (node.name ?? '') : nativeElementName(node),
      x: meta.base?.x === undefined ? 0 : mToMm(meta.base.x),
      y: meta.base?.y === undefined ? 0 : mToMm(meta.base.y),
      rotation: meta.base?.rotation ?? 0,
      opacity: meta.base?.opacity ?? 1,
      locked: meta.base?.locked ?? false,
      hidden: node.visible === false,
      levelId: levelIdOf(node),
    })

  // --- Éléments ---
  const clearOutlines = roomClearOutlines(nodes)
  const elements: { order: number; element: CanvasElement }[] = []
  const wallSegments = new Map<string, { node: SceneNodeData; meta: FabricsNodeMeta }[]>()

  for (const node of Object.values(nodes)) {
    const meta = metaOf(node) ?? (isNativeElementNode(node) ? nativeMeta(node) : undefined)
    if (!meta || node.type === 'level' || node.type === 'building' || node.type === 'site') continue
    const props = meta.props ?? {}
    const push = (element: CanvasElement) => elements.push({ order: meta.order, element })

    switch (node.type) {
      case 'wall': {
        const list = wallSegments.get(meta.id) ?? []
        list.push({ node, meta })
        wallSegments.set(meta.id, list)
        break
      }
      case 'door':
      case 'window':
        push(openingOf(node, meta))
        break
      case 'zone': {
        // Pièce fermée par des murs : son sol intérieur (modèle de Fabrics) ; sinon le contour tracé.
        const outline = clearOutlines.get(node.id) ?? (node.polygon as Vec2[])
        // M24 ter A1 : la zone et son contour à l'axe, pour la surface « axe des murs » (`roomArea.ts`).
        push({
          ...baseOf(node, meta),
          type: 'room',
          points: planPointsToFlat(outline),
          ...props,
          zoneId: node.id,
          axisPoints: planPointsToFlat(node.polygon as Vec2[]),
          ...labelOffsetOf(node.labelOffset),
          ...(DEFAULT_ROOM_NAME.test(node.name ?? '') ? { autoNamed: true } : {}),
        } as CanvasElement)
        break
      }
      case 'item': {
        const asset = node.asset as { id: string; dimensions: Vec3 }
        const position = node.position as Vec3
        const width = mToMm(asset.dimensions[0])
        const depth = mToMm(asset.dimensions[2])
        const rotation = sceneRotationToDegrees((node.rotation as Vec3)[1])
        const [x, y] = furnitureCorner(mToMm(position[0]), mToMm(position[2]), width, depth, rotation)
        push({ ...baseOf(node, meta), x, y, rotation, type: 'furniture', symbol: asset.id, width, depth, ...props } as CanvasElement)
        break
      }
      case 'structural-grid': {
        const [x1, y1] = node.start as Vec2
        const [x2, y2] = node.end as Vec2
        push({
          ...baseOf(node, meta),
          type: 'axis',
          points: [mToMm(x1), mToMm(y1), mToMm(x2), mToMm(y2)],
          label: (props.label as string | undefined) ?? (node.label as string),
        } as CanvasElement)
        break
      }
      case 'construction-dimension': {
        const [a, b] = node.anchors as Vec3[]
        const baseline = node.baseline as { origin: Vec2; direction: Vec2 }
        const x1 = mToMm(a[0])
        const y1 = mToMm(a[2])
        const origin: Vec2 = [mToMm(baseline.origin[0]), mToMm(baseline.origin[1])]
        push({
          ...baseOf(node, meta),
          type: 'dimension',
          points: [x1, y1, mToMm(b[0]), mToMm(b[2])],
          offset: dimensionOffset(x1, y1, origin, baseline.direction),
          ...props,
        } as CanvasElement)
        break
      }
      // Toitures et escaliers convertis (M19 B6) : élément recalculé depuis la géométrie de Fabrics.
      case 'roof': {
        const roof = roofFromScene(node, nodes)
        if (roof) push({ ...roof, ...defined({ levelId: levelIdOf(node) }) } as CanvasElement)
        break
      }
      case 'stair': {
        const stair = stairFromScene(node, nodes)
        if (stair) push({ ...stair, ...defined({ levelId: levelIdOf(node) }) } as CanvasElement)
        break
      }
      default:
        if (FABRICS_KINDS.has(node.type)) {
          const element = node.element as Record<string, unknown>
          const type = element.type as string
          push({
            ...lengthsToMillimetres(element, LENGTH_FIELDS[type] ?? []),
            id: meta.id,
            name: node.name ?? '',
            hidden: node.visible === false,
            ...defined({ levelId: levelIdOf(node) }),
          } as unknown as CanvasElement)
        }
    }
  }

  for (const [, segments] of wallSegments) {
    segments.sort((a, b) => (a.meta.segment ?? 0) - (b.meta.segment ?? 0))
    const { node: first, meta } = segments[0]
    const start = first.start as Vec2
    // Mur natif tracé face extérieure sur le trait (2026-12-04) : Fabrics le lit à son axe.
    const justified = !metaOf(first) && segments.length === 1 && first.justification !== undefined
    const axis = justified ? wallAxisOf(first as unknown as Parameters<typeof wallAxisOf>[0]) : null
    const points = meta.degenerate
      ? [mToMm(start[0]), mToMm(start[1])]
      : axis
        ? planPointsToFlat([axis.start, axis.end])
        : planPointsToFlat([start, ...segments.map((s) => s.node.end as Vec2)])
    const wall: WallElement = {
      ...(baseOf(first, meta) as Omit<WallElement, 'type' | 'points' | 'thickness' | 'height' | 'fill'>),
      type: 'wall',
      points,
      // Mur de Fabrics sans épaisseur ni hauteur : celles de son panneau (0,1 m, hauteur du niveau).
      thickness: mToMm((first.thickness as number | undefined) ?? DEFAULT_WALL_THICKNESS),
      height:
        first.height === undefined || first.height === null
          ? (levelHeights.get(levelNodeOf(first, nodes)?.id ?? '') ?? mToMm(LEGACY_LEVEL_HEIGHT))
          : mToMm(first.height as number),
      ...(meta.props as { fill: string; material?: WallElement['material'] }),
      ...wallLayersOf(first),
      ...((meta.props as { material?: unknown }).material ? {} : wallMaterialOfAssembly(first.assembly)),
      // Porteur ou cloison (C2) : le premier tronçon qui le dit.
      ...loadBearingOf(segments.map((s) => s.node)),
    }
    elements.push({ order: meta.order, element: wall })
  }

  elements.sort((a, b) => a.order - b.order)

  const page = { ...settings.page, width: mToMm(settings.page.width), height: mToMm(settings.page.height) }
  const plan = settings.plan && {
    ...settings.plan,
    gridSize: mToMm(settings.plan.gridSize),
    defaultWallThickness: mToMm(settings.plan.defaultWallThickness),
    defaultWallHeight: mToMm(settings.plan.defaultWallHeight),
    ...(settings.plan.takeoff && { takeoff: takeoffFromScene(settings.plan.takeoff) }),
    ...(settings.plan.dimensionChains && { dimensionChains: dimensionChainsFromScene(settings.plan.dimensionChains) }),
    // Nord : celui du site, seule source (U5a, B6) ; ancien réglage du plan pour les scènes d'avant.
    northAngle: northAngleOf(scene, settings.plan.northAngle),
  }
  return defined({
    version: settings.version,
    unit: settings.unit,
    page,
    elements: elements.map((e) => e.element),
    plan,
    levels: settings.levelsAbsent ? undefined : levels,
    // Toitures et escaliers dessinés dans Fabrics (M19 B6) : leurs quantités, pour les métrés.
    sceneQuantities: sceneQuantitiesOf(scene),
    // Toitures de Fabrics dessinées par les façades et coupes (M20 20.1c), hors métrés.
    nativeRoofs: (() => {
      const roofs = nativeRoofElements(scene.nodes)
      return roofs.length > 0 ? roofs : undefined
    })(),
  }) as FabricsDocument

  function openingOf(node: SceneNodeData, meta: FabricsNodeMeta): OpeningElement {
    const props = meta.props ?? {}
    const position = node.position as Vec3
    const height = mToMm(node.height as number)
    const parent = node.parentId ? nodes[node.parentId] : undefined
    const parentMeta =
      parent?.type === 'wall' ? (metaOf(parent) ?? { id: parent.id, order: 0, segment: 0 }) : undefined
    return {
      ...baseOf(node, meta),
      type: 'opening',
      ...defined({ style: props.style as OpeningElement['style'], tiltTurn: props.tiltTurn as boolean | undefined }),
      kind: props.kind as OpeningElement['kind'],
      wallId: parentMeta ? parentMeta.id : (props.wallId as string),
      segmentIndex: parentMeta ? (parentMeta.segment ?? 0) : (props.segmentIndex as number),
      offset: mToMm(position[0]),
      width: mToMm(node.width as number),
      height,
      sillHeight: roundMm(mToMm(position[1]) - height / 2),
      hinge: node.hingesSide === 'right' ? 'end' : 'start',
      side: node.side === 'back' ? 'right' : 'left',
    } as OpeningElement
  }
}

/**
 * Le plan sans ce que sa lecture calcule pour chaque pièce (M24 ter A1 : `zoneId`, `axisPoints`) :
 * pour comparer un plan relu de la scène au plan d'origine (aller-retour sans perte, gate G1).
 */
export function withoutReadingView(document: FabricsDocument): FabricsDocument {
  return {
    ...document,
    elements: document.elements.map((element) => {
      if (element.type !== 'room' || (element.zoneId === undefined && element.axisPoints === undefined)) return element
      const { zoneId: _zone, axisPoints: _axis, ...plain } = element
      return plain
    }),
  }
}

/** M24 ter C4 : décalage de l'étiquette d'une pièce (mètres de la scène → mm), absent s'il est nul. */
function labelOffsetOf(offset: unknown): { labelOffset?: [number, number] } {
  if (!Array.isArray(offset) || offset.length !== 2) return {}
  const [dx, dy] = offset.map((v) => roundMm(mToMm(Number(v) || 0)))
  return dx === 0 && dy === 0 ? {} : { labelOffset: [dx, dy] }
}
