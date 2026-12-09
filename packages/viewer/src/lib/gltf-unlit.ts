import type { Material, Mesh, Object3D } from 'three'

export function importedUnlitMaterial(material: Material | null): boolean {
  return material?.userData.fabricsImportedUnlit === true
}

/** Native basic materials still use AO; imported unlit assets already own their lighting. */
export function preserveGltfUnlit() {
  return {
    name: 'FABRICS_imported_unlit',
    afterRoot({ scenes }: { scenes: Object3D[] }) {
      for (const scene of scenes) {
        scene.traverse((object) => {
          const mesh = object as Mesh
          if (!mesh.isMesh) return
          for (const material of [mesh.material].flat()) {
            if ('isMeshBasicMaterial' in material) material.userData.fabricsImportedUnlit = true
          }
        })
      }
      return null
    },
  }
}
