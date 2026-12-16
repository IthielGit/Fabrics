/**
 * Nez de dalle des plans venus de Fabrics, pour la vue 3D seulement (demande de l'utilisateur du
 * 2026-12-16). Un mur de Fabrics a sa hauteur sous plafond (250 cm) et le niveau sa hauteur d'étage
 * (270 cm) : la dalle de 20 cm qui les sépare n'est pas un nœud de la scène, et la 3D montrait un vide
 * sombre entre les étages (et sous le toit). On dessine à la place une bande de béton sur chaque mur,
 * du haut du mur au haut du niveau. Rien n'est écrit dans la scène : métrés, IFC et exports ne
 * changent pas. Fonction pure, longueurs en mètres (repère du niveau).
 */

type SceneNodeLike = {
  id: string
  type: string
  parentId?: string | null
  visible?: boolean
  metadata?: unknown
  [key: string]: unknown
}

export interface SlabEdgeBand {
  /** Nœud du mur. */
  wallId: string
  /** Nœud du niveau qui porte le mur (la bande se dessine dans son repère). */
  levelId: string
  start: [number, number]
  end: [number, number]
  thickness: number
  /** Bas de la bande (haut du mur) et haut (haut du niveau), au-dessus du plancher du niveau. */
  bottom: number
  top: number
}

/** Écart toléré entre le vide et l'épaisseur de dalle (arrondis des conversions mm → m). */
const EPS = 1e-6

const fabricsMeta = (node: SceneNodeLike | undefined): Record<string, unknown> | undefined => {
  const meta = node?.metadata as { fabrics?: Record<string, unknown> } | undefined
  return meta && typeof meta.fabrics === 'object' && meta.fabrics !== null ? meta.fabrics : undefined
}

const isPoint = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length >= 2 && Number.isFinite(value[0]) && Number.isFinite(value[1])

/**
 * Bandes de nez de dalle : un mur venu de Fabrics, droit, visible, qui s'arrête sous le haut de son
 * niveau d'au plus l'épaisseur de dalle du niveau. Un muret (garde-corps, mur de jardin) reste tel quel.
 */
export function slabEdgeBands(nodes: Readonly<Record<string, SceneNodeLike>>): SlabEdgeBand[] {
  const bands: SlabEdgeBand[] = []
  for (const node of Object.values(nodes)) {
    if (node.type !== 'wall' || node.visible === false || !fabricsMeta(node)) continue
    if (node.curveOffset || node.endHeightOffset || node.justification || node.wallType === 'curtain' || node.wallType === 'railing') continue
    const level = node.parentId ? nodes[node.parentId] : undefined
    if (level?.type !== 'level' || level.visible === false) continue
    const slab = fabricsMeta(level)?.slabThickness
    const levelHeight = level.height
    const height = node.height
    const thickness = node.thickness
    if (typeof slab !== 'number' || typeof levelHeight !== 'number' || typeof height !== 'number') continue
    if (typeof thickness !== 'number' || thickness <= 0) continue
    const gap = levelHeight - height
    if (gap <= EPS || gap > slab + EPS) continue
    if (!isPoint(node.start) || !isPoint(node.end)) continue
    const [x1, z1] = node.start
    const [x2, z2] = node.end
    if (Math.hypot(x2 - x1, z2 - z1) <= EPS) continue
    bands.push({
      wallId: node.id,
      levelId: level.id,
      start: [x1, z1],
      end: [x2, z2],
      thickness,
      bottom: height,
      top: levelHeight,
    })
  }
  return bands
}
