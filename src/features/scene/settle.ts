/**
 * Passage d'une scène par le chargement de Fabrics (`setScene`) : migrations, liens réparés et
 * pièces reprises par Fabrics (contour à l'axe des murs, murs de bord). C'est la scène telle que
 * Fabrics la garde ; toute scène enregistrée ou affichée par Fabrics passe par là (M18).
 */
import { getSceneDocument, useScene } from '@fabrics/core'
import { upgradeLegacyRoofsAndStairs } from './migrate/roofStairNodes'
import { registerFabricsNodes } from './nodes/fabricsNodes'
import type { PlanScene } from './sceneTypes'

export function settleScene(input: PlanScene): PlanScene {
  registerFabricsNodes()
  // Plans enregistrés avant M19 B6 : toitures et escaliers deviennent des nœuds de Fabrics.
  const scene = upgradeLegacyRoofsAndStairs(input)
  useScene.getState().setScene(scene.nodes as never, scene.rootNodeIds as never)
  const doc = getSceneDocument()
  return { nodes: doc.nodes as unknown as PlanScene['nodes'], rootNodeIds: [...(doc.rootNodeIds as string[])] }
}
