import { emitter, sceneRegistry, useScene } from '@pascal-app/core'
import { useViewer } from '@pascal-app/viewer'
import { Box3, Vector3 } from 'three'
import { pascalNodeIdsOf, pascalLevelIdOf, type PlanBox } from '../features/scene/view/pascalTargets'
import type { SceneNodeData } from '../features/scene/sceneTypes'

/**
 * « Voir sur le plan » dans l'éditeur Pascal (correction du 2026-11-30) : affiche le niveau, sélectionne
 * les nœuds des éléments signalés et cadre la vue dessus (3D, et plan 2D même sans vue 3D, par la
 * demande de cadrage de Pascal). `fallback` : zone du point en mm de plan, quand aucun nœud n'est
 * dessiné (un manque entre des murs n'a pas d'élément).
 */
export function showOnPascalPlan(fabricsIds: readonly string[], fabricsLevelId: string | null, fallback: PlanBox | null): boolean {
  const nodes = useScene.getState().nodes as unknown as Record<string, SceneNodeData>
  const levelId = pascalLevelIdOf(nodes, fabricsLevelId)
  const ids = pascalNodeIdsOf(nodes, fabricsIds)
  const viewer = useViewer.getState()
  if (levelId) {
    const buildingId = nodes[levelId]?.parentId ?? viewer.selection.buildingId
    viewer.setSelection({ buildingId: buildingId as never, levelId: levelId as never, zoneId: null, selectedIds: ids as never })
  } else {
    viewer.setSelection({ selectedIds: ids as never })
  }

  // Boîte des objets dessinés, sinon celle du point (plan en mm → monde en m ; x, puis z = y du plan).
  const box = new Box3()
  for (const id of ids) {
    const object = sceneRegistry.nodes.get(id)
    if (object) box.expandByObject(object)
  }
  if (box.isEmpty() && fallback) {
    // Coins de la zone dans le repère du niveau (plan [x, z] en m), placés par le niveau et son
    // bâtiment (position, rotation), comme Pascal le fait pour une pièce.
    const level = levelId ? sceneRegistry.nodes.get(levelId) : undefined
    level?.updateWorldMatrix(true, false)
    for (const x of [fallback.minX, fallback.maxX]) {
      for (const z of [fallback.minY, fallback.maxY]) {
        for (const y of [0, 2.5]) {
          const corner = new Vector3(x / 1000, y, z / 1000)
          if (level) corner.applyMatrix4(level.matrixWorld)
          box.expandByPoint(corner)
        }
      }
    }
  }
  if (box.isEmpty()) return ids.length > 0
  // Un peu d'air autour de l'élément, pour le voir dans son contexte.
  box.expandByScalar(0.5)
  emitter.emit('camera-controls:frame', { bounds: { min: box.min.toArray(), max: box.max.toArray() } })
  return true
}
