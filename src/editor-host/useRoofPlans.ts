import { useScene } from '@fabrics/core'
import { useCallback } from 'react'
import type { PlanOverlay } from '../features/building/views/drawing'
import type { SceneNodeData } from '../features/scene/sceneTypes'
import { sceneRoofStairSymbols } from '../features/scene/view/levelPlanSymbols'
import { sceneRoofPlan, type RoofPlanData } from '../features/scene/view/roofPlanData'

/**
 * Plan de toiture d'un niveau, lu dans la scène ouverte (M20 20.1b) : contour et pentes des toitures
 * de Fabrics, escalier d'accès au toit. `null` si le niveau n'a pas de toiture de Fabrics.
 */
export function useRoofPlans(): (fabricsLevelId: string) => { plan: RoofPlanData; stair: PlanOverlay | null } | null {
  const nodes = useScene((state) => state.nodes) as unknown as Record<string, SceneNodeData>
  return useCallback(
    (fabricsLevelId: string) => {
      const plan = sceneRoofPlan(nodes, fabricsLevelId)
      return plan ? { plan, stair: sceneRoofStairSymbols(nodes, fabricsLevelId) } : null
    },
    [nodes],
  )
}
