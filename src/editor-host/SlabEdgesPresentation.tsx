import { sceneRegistry, useScene } from '@fabrics/core'
import { createDefaultMaterial, isConstructionRevealBusy, useViewer } from '@fabrics/viewer'
import { createPortal, useFrame } from '@react-three/fiber'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Group, Object3D } from 'three'
import { type SlabEdgeBand, slabEdgeBands } from '../features/scene/slabEdges'

/** Béton du nez de dalle, un peu plus soutenu que l'enduit des murs. */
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

function SlabEdge({ band, material }: { band: SlabEdgeBand; material: ReturnType<typeof createDefaultMaterial> }) {
  const [x1, z1] = band.start
  const [x2, z2] = band.end
  const length = Math.hypot(x2 - x1, z2 - z1)
  // Prolongée d'une demi-épaisseur à chaque bout : les angles sont fermés comme ceux des murs.
  return (
    <mesh
      castShadow
      position={[(x1 + x2) / 2, (band.bottom + band.top) / 2, (z1 + z2) / 2]}
      raycast={noRaycast}
      receiveShadow
      rotation={[0, Math.atan2(-(z2 - z1), x2 - x1), 0]}
    >
      <boxGeometry args={[length + band.thickness, band.top - band.bottom, band.thickness]} />
      <primitive attach="material" object={material} />
    </mesh>
  )
}
