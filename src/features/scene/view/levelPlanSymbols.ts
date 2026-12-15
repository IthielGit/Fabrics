/**
 * Escaliers et objets du catalogue de Fabrics d'un niveau, prêts pour le plan de niveau de Fabrics
 * (ADR 0007). La géométrie vient de Fabrics (`collectSheetGeometry`, réglages d'un document, sans
 * annotations) ; la conversion est faite par `floorplanToDrawing`.
 */
import { type AnyNode, type AnyNodeDefinition, type AnyNodeId, type FloorplanGeometry, nodeRegistry, registerNode } from '@fabrics/core'
import { collectSheetGeometry } from '@fabrics/editor'
// Textes des modules en français (« MONTANT » / « DESCENDANT ») aussi pour un export sans l'éditeur ouvert.
import '../../../i18n/editorCatalog'
import { builtinPlugin } from '@fabrics/nodes'
import type { DrawCategory } from '../../building/views/drawing'
import { tagOverlay } from '../../building/views/graphicStyles'
import type { SceneNodeData } from '../sceneTypes'
import { floorplanToDrawing, mergeSymbols, type PlanSymbols } from './planSymbols'

/** Types de nœuds dessinés par Fabrics sur les feuilles de Fabrics. */
export const FABRICS_DRAWN_TYPES: ReadonlySet<string> = new Set(['stair', 'item', 'column'])

/** Types dessinés en matière coupée (noir plein, sur les murs). */
const CUT_TYPES: ReadonlySet<string> = new Set(['column'])

/** Catégorie (calque) de chaque type dessiné, pour la visibilité (M20 20.5). */
const CATEGORY_OF: Readonly<Record<string, DrawCategory>> = { stair: 'stairs', item: 'furniture', column: 'columns' }

const NO_ANNOTATIONS = {
  automaticDimensions: false,
  contextualDimensions: false,
  manualDimensions: false,
  measurements: false,
  openingMarks: false,
  structuralGrids: false,
  roomLabels: false,
  roomDetails: false,
  roofPlan: false,
  stairAnnotations: false,
} as const

/**
 * Types de nœuds de Fabrics (escalier, objet…) : enregistrés au démarrage de l'éditeur
 * (`src/editor-host/bootstrap.ts`) ; ici aussi pour les exports et les tests lancés sans l'éditeur.
 */
function ensureBuiltinNodes(): void {
  for (const def of builtinPlugin.nodes ?? []) {
    if (!nodeRegistry.has((def as AnyNodeDefinition).kind)) registerNode(def as AnyNodeDefinition)
  }
}

/** Nœud de niveau de la scène qui porte ce niveau Fabrics (id Fabrics gardé en métadonnée, ou id du nœud). */
export function levelNodeIdOf(nodes: Readonly<Record<string, SceneNodeData>>, fabricsLevelId: string): string | null {
  for (const node of Object.values(nodes)) {
    if (node.type !== 'level') continue
    const meta = (node.metadata as { fabrics?: { id?: string } } | undefined)?.fabrics
    if (meta?.id === fabricsLevelId || node.id === fabricsLevelId) return node.id
  }
  return null
}

/**
 * Symbole d'un objet pour la feuille : son modèle, plus les textes de ses annotations marqués pour
 * l'impression (sens d'un escalier, M24 ter C5). Les autres textes et annotations restent écartés.
 */
function sheetSymbol(entry: { model: FloorplanGeometry | null; annotations: FloorplanGeometry | null }, cut: boolean): PlanSymbols {
  const model = floorplanToDrawing(entry.model, { cut })
  if (cut || !entry.annotations) return model
  return { ...model, texts: [...model.texts, ...floorplanToDrawing(entry.annotations).texts] }
}

/** Montée d'un escalier de Fabrics (m) : somme des hauteurs de ses volées. */
function stairRise(nodes: Readonly<Record<string, SceneNodeData>>, stair: SceneNodeData): number {
  return (stair.children ?? []).reduce((sum, id) => sum + (((nodes[id] as { height?: number } | undefined)?.height) ?? 0), 0)
}

/**
 * Niveau directement en dessous (nœud de niveau de Fabrics, même parent, rang `level` juste inférieur).
 */
function levelBelow(nodes: Readonly<Record<string, SceneNodeData>>, levelId: string): SceneNodeData | null {
  const rank = (n: SceneNodeData) => (n as unknown as { level?: number }).level
  const level = nodes[levelId]
  const own = rank(level) ?? 0
  const candidates = Object.values(nodes).filter(
    (n) => n.type === 'level' && n.parentId === level.parentId && typeof rank(n) === 'number' && rank(n)! < own,
  )
  return candidates.sort((a, b) => rank(b)! - rank(a)!)[0] ?? null
}

/** Niveau directement au-dessus (même parent, rang `level` juste supérieur) ; `null` s'il n'y en a pas. */
function levelAbove(nodes: Readonly<Record<string, SceneNodeData>>, levelId: string): SceneNodeData | null {
  const rank = (n: SceneNodeData) => (n as unknown as { level?: number }).level
  const level = nodes[levelId]
  const own = rank(level) ?? 0
  const candidates = Object.values(nodes).filter(
    (n) => n.type === 'level' && n.parentId === level.parentId && typeof rank(n) === 'number' && rank(n)! > own,
  )
  return candidates.sort((a, b) => rank(a)! - rank(b)!)[0] ?? null
}

/**
 * Escaliers qui arrivent sur ce niveau depuis le niveau du dessous (M20 20.1b) : comme sur les plans
 * de la référence (Villa ROOMIT, R+1), l'escalier qui monte du RDC est dessiné sur le plan du R+1.
 * Arrive ici un escalier du niveau du dessous dont `toLevelId` est ce niveau, ou, sans `toLevelId`,
 * qui monte d'au moins 90 % de la hauteur de son niveau (règle des escaliers convertis par Fabrics).
 */
function arrivingStairIds(nodes: Readonly<Record<string, SceneNodeData>>, levelId: string): Set<string> {
  const below = levelBelow(nodes, levelId)
  const ids = new Set<string>()
  if (!below) return ids
  const belowHeight = (below as { height?: number }).height ?? 0
  for (const node of Object.values(nodes)) {
    if (node.type !== 'stair' || node.parentId !== below.id) continue
    const to = (node as { toLevelId?: string | null }).toLevelId
    if (to === levelId || (to == null && belowHeight > 0 && stairRise(nodes, node) >= 0.9 * belowHeight)) ids.add(node.id)
  }
  return ids
}

/**
 * Symboles des escaliers et objets de Fabrics d'un niveau Fabrics, en mm, plus les escaliers qui
 * arrivent du niveau du dessous ; `null` s'il n'y en a pas.
 */
export function sceneLevelSymbols(nodes: Readonly<Record<string, SceneNodeData>>, fabricsLevelId: string): PlanSymbols | null {
  const levelId = levelNodeIdOf(nodes, fabricsLevelId)
  if (!levelId) return null
  ensureBuiltinNodes()
  // Escaliers qui arrivent du dessous : rattachés à ce niveau comme dans l'éditeur 2D (`toLevelId`), pour être
  // dessinés une seule fois et dans le sens de ce niveau (« DESCENDANT », flèche inversée, M24 ter C5).
  const arriving = arrivingStairIds(nodes, levelId)
  const linkedNodes =
    arriving.size === 0
      ? nodes
      : Object.fromEntries(
          Object.entries(nodes).map(([id, node]) => [id, arriving.has(id) ? { ...node, toLevelId: levelId } : node]),
        )
  const entries = collectSheetGeometry({
    nodes: linkedNodes as unknown as Record<string, AnyNode>,
    levelId: levelId as AnyNodeId,
    drawingType: 'floor-plan',
    annotationVisibility: NO_ANNOTATIONS,
    accept: (node) => FABRICS_DRAWN_TYPES.has(node.type),
    unit: 'metric',
    metricNotation: 'centimeters',
  })
  if (entries.length === 0) return null
  return mergeSymbols(entries.map((e) => tagOverlay(sheetSymbol(e, CUT_TYPES.has(e.type)), CATEGORY_OF[e.type] ?? 'furniture')))
}

/**
 * Escaliers d'accès au toit d'un niveau, pour le plan de toiture (M20 20.1b, D20-11) : ceux qui montent
 * jusqu'en haut du niveau (au moins 90 % de sa hauteur) sans arriver sur un niveau au-dessus (pas de
 * `toLevelId`, pas de niveau directement au-dessus). Dessinés comme sur le plan de niveau ; `null` s'il n'y en a pas.
 */
export function sceneRoofStairSymbols(nodes: Readonly<Record<string, SceneNodeData>>, fabricsLevelId: string): PlanSymbols | null {
  const levelId = levelNodeIdOf(nodes, fabricsLevelId)
  if (!levelId) return null
  const height = (nodes[levelId] as { height?: number }).height ?? 0
  if (levelAbove(nodes, levelId)) return null
  const ids = new Set(
    Object.values(nodes)
      .filter((n) => n.type === 'stair' && n.parentId === levelId && (n as { toLevelId?: string | null }).toLevelId == null && height > 0 && stairRise(nodes, n) >= 0.9 * height)
      .map((n) => n.id),
  )
  if (ids.size === 0) return null
  ensureBuiltinNodes()
  const entries = collectSheetGeometry({
    nodes: nodes as unknown as Record<string, AnyNode>,
    levelId: levelId as AnyNodeId,
    drawingType: 'floor-plan',
    annotationVisibility: NO_ANNOTATIONS,
    accept: (node) => ids.has(node.id),
    unit: 'metric',
    metricNotation: 'centimeters',
  })
  if (entries.length === 0) return null
  return mergeSymbols(entries.map((e) => tagOverlay(sheetSymbol(e, false), 'stairs')))
}
