import {
  acquireSceneHistoryPause,
  justifyOutlineWalls,
  useScene,
  type WallNode,
  type WallPlanPoint,
} from '@fabrics/core'

/**
 * Fabrics (2026-12-04): a Walls run closed back on its first corner is the
 * OUTSIDE of its walls, as a Rectangle or a closed Polygon is — each wall's
 * thickness goes inside the outline, so a 2000 mm run measures 2000 mm
 * outside. Written into the closing wall's history step (paused history: one
 * Ctrl+Z still removes the closing wall, and the run is centred again only
 * with the walls it undoes). Walls the run no longer owns are skipped.
 */
export function justifyClosedWallChain(chainWallIds: readonly string[]): void {
  const { nodes, readOnly } = useScene.getState()
  if (readOnly) return
  const walls = chainWallIds.flatMap((id) => {
    const node = nodes[id as WallNode['id']]
    return node?.type === 'wall' ? [node] : []
  })
  if (walls.length < 3) return
  const outline: WallPlanPoint[] = walls.map((wall) => wall.start)
  // A wall lined up with a wall outside the run keeps that wall's side (Fabrics, 2026-12-16).
  const chain = new Set(walls.map((wall) => wall.id))
  const existing = Object.values(nodes).filter(
    (node): node is WallNode =>
      node.type === 'wall' && node.parentId === walls[0]!.parentId && !chain.has(node.id),
  )
  const justified = justifyOutlineWalls(walls, outline, existing)
  const updates = justified
    .filter((wall, index) => wall !== walls[index])
    .map((wall) => ({ id: wall.id, data: { justification: wall.justification } }))
  if (!updates.length) return
  const release = acquireSceneHistoryPause(useScene)
  try {
    useScene.getState().updateNodes(updates)
  } finally {
    release()
  }
}
