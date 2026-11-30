import type { SceneNodeData } from '../sceneTypes'

/** Zone d'un point signalé, en mm de plan Fabrics. */
export interface PlanBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function fabricsIdOf(node: SceneNodeData): string | undefined {
  const meta = node.metadata?.fabrics as { id?: unknown } | undefined
  return typeof meta?.id === 'string' ? meta.id : undefined
}

/**
 * Nœuds de la scène qui portent ces éléments Fabrics (correction du 2026-11-30, « Voir sur le plan ») :
 * un élément venu de Fabrics garde son identifiant dans `metadata.fabrics.id` (un mur à plusieurs
 * côtés en donne plusieurs nœuds) ; un élément dessiné dans Pascal a l'identifiant de son nœud.
 * Niveaux exclus : ils se choisissent à part (`pascalLevelIdOf`).
 */
export function pascalNodeIdsOf(nodes: Readonly<Record<string, SceneNodeData>>, fabricsIds: readonly string[]): string[] {
  const wanted = new Set(fabricsIds)
  const found: string[] = []
  for (const node of Object.values(nodes)) {
    if (node.type === 'level' || node.type === 'building' || node.type === 'site') continue
    const id = fabricsIdOf(node)
    if (wanted.has(node.id) || (id !== undefined && wanted.has(id))) found.push(node.id)
  }
  return found
}

/** Nœud du niveau Fabrics (`metadata.fabrics.id`, ou un niveau créé dans Pascal) ; `null` s'il n'existe pas. */
export function pascalLevelIdOf(nodes: Readonly<Record<string, SceneNodeData>>, fabricsLevelId: string | null): string | null {
  if (!fabricsLevelId) return null
  for (const node of Object.values(nodes)) {
    if (node.type !== 'level') continue
    if (node.id === fabricsLevelId || fabricsIdOf(node) === fabricsLevelId) return node.id
  }
  return null
}
