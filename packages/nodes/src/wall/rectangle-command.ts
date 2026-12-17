import {
  type AnyNodeId,
  attachRectangleToWalls,
  justifyOutlineWalls,
  planWallRectangle,
  resolveWallConstruction,
  runAsSingleSceneHistoryStep,
  useScene,
  type WallConstructionOptions,
  type WallNode,
  type WallPlanPoint,
} from '@fabrics/core'

export function createWallRectangle(
  levelId: AnyNodeId,
  drawnStart: WallPlanPoint,
  drawnEnd: WallPlanPoint,
  defaults: Partial<WallNode> = {},
  options?: WallConstructionOptions,
) {
  const scene = useScene.getState()
  if (scene.readOnly) throw Error('This scene is read-only.')
  const levelWalls = Object.values(scene.nodes).filter(
    (node): node is WallNode => node.type === 'wall' && node.parentId === levelId,
  )
  // Fabrics (2026-12-17): a side drawn against an existing wall is laid onto it, so the walls merge.
  const { start, end } = attachRectangleToWalls(drawnStart, drawnEnd, levelWalls)
  const plan = planWallRectangle(scene.nodes, { levelId, start, end, wallDefaults: defaults })
  if (!plan.changes.create.length && !plan.changes.update.length && !plan.changes.delete.length)
    return []
  const construction = resolveWallConstruction(scene.nodes, levelId, plan.walls, options)
  // Fabrics: the drawn rectangle is the OUTSIDE of the walls; their thickness goes inside.
  const outline: WallPlanPoint[] = [start, [end[0], start[1]], end, [start[0], end[1]]]
  // A side that runs on past an existing wall keeps that wall's side, so the line stays straight.
  construction.walls = justifyOutlineWalls(construction.walls, outline, levelWalls)
  const walls = new Map(construction.walls.map((w) => [w.id, w]))
  const changes = {
    ...plan.changes,
    create: plan.changes.create.map((op) => ({
      ...op,
      node: walls.get(op.node.id as WallNode['id']) ?? op.node,
    })),
  }
  if (construction.sourceSupportUpdate) changes.update.push(construction.sourceSupportUpdate)
  runAsSingleSceneHistoryStep(useScene, () => scene.applyNodeChanges(changes))
  return construction.walls
}
