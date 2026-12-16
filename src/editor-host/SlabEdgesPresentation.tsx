import { sceneRegistry, useScene } from '@fabrics/core'
import { createDefaultMaterial, isConstructionRevealBusy, useViewer } from '@fabrics/viewer'
import { createPortal, useFrame } from '@react-three/fiber'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Group, Material, Mesh, Object3D } from 'three'
import { type SlabEdgeBand, slabEdgeBands } from '../features/scene/slabEdges'

/** Béton du nez de dalle, tant que le maillage de son mur n'est pas encore monté. */
const SLAB_EDGE_COLOR = '#bdb8ae'

const noRaycast = () => null

/**
 * Nez de dalle des plans venus de Fabrics (`slabEdgeBands`), dessinés dans le repère de chaque
 * niveau : ils suivent les étages empilés, éclatés ou masqués. Affichage seulement : rien n'est écrit
 * dans la scène, et un clic les traverse.
 */
export default function SlabEdgesPresentation() {
  const nodes = useScene((state) => state.nodes)
  const shading = useViewer((state) => state.shading)
  const byLevel = useMemo(() => {
    const groups = new Map<string, SlabEdgeBand[]>()
    for (const band of slabEdgeBands(nodes as never)) groups.set(band.levelId, [...(groups.get(band.levelId) ?? []), band])
    return groups
  }, [nodes])
  const material = useMemo(() => createDefaultMaterial(SLAB_EDGE_COLOR, 0.95, shading), [shading])
  useEffect(() => () => material.dispose(), [material])

  // Les niveaux se montent avec la scène, parfois après ce calque : on les cherche à chaque image.
  const [hosts, setHosts] = useState<ReadonlyMap<string, Object3D>>(new Map())
  const groups = useRef(new Set<Group>())
  useFrame(() => {
    let changed = hosts.size !== byLevel.size
    for (const levelId of byLevel.keys()) if (sceneRegistry.nodes.get(levelId) !== hosts.get(levelId)) changed = true
    if (changed) {
      const next = new Map<string, Object3D>()
      for (const levelId of byLevel.keys()) {
        const host = sceneRegistry.nodes.get(levelId)
        if (host) next.set(levelId, host)
      }
      setHosts(next)
    }
    // Pendant l'animation de construction, les murs arrivent un à un : la dalle attend la fin.
    const visible = !isConstructionRevealBusy()
    for (const group of groups.current) group.visible = visible
  })

  return [...byLevel].map(([levelId, bands]) => {
    const host = hosts.get(levelId)
    if (!host) return null
    return (
      <Fragment key={levelId}>
        {createPortal(
          <group
            name="fabrics-slab-edges"
            ref={(group) => {
              if (!group) return
              groups.current.add(group)
              return () => {
                groups.current.delete(group)
              }
            }}
          >
            {bands.map((band) => (
              <SlabEdge band={band} key={band.wallId} material={material} />
            ))}
          </group>,
          host,
        )}
      </Fragment>
    )
  })
}

/**
 * Matériaux du mur porteur, lus sur son maillage 3D (0 tranches, 1 face a, 2 face b) : la bande prend
 * la couleur de chaque face du mur (peinture, enduit, mode coloré ou non), et suit aussi ses états
 * d'affichage (transparent, masqué en coupe, survol). Ces matériaux appartiennent au mur : on ne les
 * libère jamais ici.
 */
function wallFaceMaterials(wallId: string): { cap: Material; a: Material; b: Material } | null {
  const wall = sceneRegistry.nodes.get(wallId) as Mesh | undefined
  const material = wall?.material
  if (!material) return null
  const list = Array.isArray(material) ? material : [material]
  const cap = list[0]
  if (!cap) return null
  const a = list[1] ?? cap
  return { cap, a, b: list[2] ?? a }
}

function SlabEdge({ band, material }: { band: SlabEdgeBand; material: ReturnType<typeof createDefaultMaterial> }) {
  const [x1, z1] = band.start
  const [x2, z2] = band.end
  const length = Math.hypot(x2 - x1, z2 - z1)
  const mesh = useRef<Mesh>(null)
  // Faces de la boîte : +x, -x, +y, -y, +z, -z. Après la rotation, +z est la normale du mur
  // (-dz, dx), côté de la face a ; -z est la face b. Les bouts prennent la face b : à un angle, ils
  // affleurent la face b du mur voisin et doivent avoir sa couleur.
  useFrame(() => {
    const target = mesh.current
    if (!target) return
    const faces = wallFaceMaterials(band.wallId)
    const next = faces ? [faces.b, faces.b, faces.cap, faces.cap, faces.a, faces.b] : material
    const current = target.material
    const same = Array.isArray(next)
      ? Array.isArray(current) && current.length === next.length && next.every((entry, index) => current[index] === entry)
      : current === next
    if (!same) target.material = next
  })
  // Prolongée d'une demi-épaisseur à chaque bout : les angles sont fermés comme ceux des murs.
  return (
    <mesh
      castShadow
      material={material}
      position={[(x1 + x2) / 2, (band.bottom + band.top) / 2, (z1 + z2) / 2]}
      raycast={noRaycast}
      receiveShadow
      ref={mesh}
      rotation={[0, Math.atan2(-(z2 - z1), x2 - x1), 0]}
    >
      <boxGeometry args={[length + band.thickness, band.top - band.bottom, band.thickness]} />
    </mesh>
  )
}
