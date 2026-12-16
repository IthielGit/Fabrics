// Démarrage de l'éditeur du plan dans l'application : textes de l'éditeur, nœuds intégrés, modules
// d'extension, réglages du moteur de rendu.
import '../i18n/editorCatalog'
import {
  type AnyNodeDefinition,
  discoverPlugins,
  extendPluginDiscovery,
  loadPlugin,
  nodeRegistry,
  registerNode,
} from '@fabrics/core'
import { registerEditorHostPanel, setRoomQuantitiesSource } from '@fabrics/editor'
import { builtinPlugin } from '@fabrics/nodes'
import { bonesHostPanel, bonesPlugin } from '@fabrics/plugin-bones'
import { environmentHostPanel, environmentPlugin, environmentPresentation } from '@fabrics/plugin-environment'
import { treesHostPanel, treesPlugin } from '@fabrics/plugin-trees'
import { configureViewer, registerViewerPresentation } from '@fabrics/viewer'
import '../i18n/t'
import { registerFabricsIfcExport } from './ifcExportHost'
import { pinCentimetres } from './lengthUnits'
import { useRoomQuantities } from '../components/editor/useRoomQuantities'

// Longueurs en cm, surfaces en m² (choix de l'utilisateur du 2026-12-05 ; avant : mm, M19 B1).
pinCentimetres()

// Quantités de pièce de l'inspecteur : celles des métrés (M24 bis U5d, B10).
setRoomQuantitiesSource(useRoomQuantities)

// Fichiers du moteur (sons, icônes) servis par Fabrics (`vite.config.ts`). Les objets du catalogue
// viennent du CDN de Fabrics (adresse par défaut du moteur).
configureViewer({ sfxBaseUrl: '/audios/sfx', iconsBaseUrl: '/icons' })

// Garde contre un second chargement (rechargement à chaud) : `registerNode` refuse un type en double.
let builtinsLoaded = false
let externalsStarted = false

function loadBuiltins(): void {
  if (builtinsLoaded) return
  builtinsLoaded = true
  for (const def of builtinPlugin.nodes ?? []) {
    if (nodeRegistry.has((def as AnyNodeDefinition).kind)) continue
    registerNode(def as AnyNodeDefinition)
  }
}

async function loadExternalPlugins(): Promise<void> {
  if (externalsStarted) return
  externalsStarted = true
  for (const plugin of await discoverPlugins()) await loadPlugin(plugin)
}

// Modules de Fabrics, comme dans Fabrics lancé seul (D81).
// Mint (objets 3D générés, service externe) : retiré à la demande de l'utilisateur le 2026-11-18.
// Réalité virtuelle : retirée à la demande de l'utilisateur le 2026-12-15 (M24 quater) ; un projet qui
// l'avait installée garde l'identifiant dans sa liste, sans effet.
extendPluginDiscovery(async () => [treesPlugin])
registerEditorHostPanel(treesHostPanel)
extendPluginDiscovery(async () => [environmentPlugin])
registerEditorHostPanel(environmentHostPanel)
registerViewerPresentation(environmentPresentation as never)
// Nez de dalle entre les étages des plans venus de Fabrics (3D seulement, sans rien écrire dans la scène).
registerViewerPresentation({ id: 'fabrics:slab-edges:presentation', component: () => import('./SlabEdgesPresentation') })
extendPluginDiscovery(async () => [bonesPlugin])
// Comme dans Fabrics : Bones (ossature) n'est pas installé par défaut, on l'ajoute par projet.
registerEditorHostPanel({ ...bonesHostPanel, defaultInstalled: false })
extendPluginDiscovery(async () => {
  const { poolHostPanel, poolPlugin } = await import('@fabrics/plugin-pool')
  registerEditorHostPanel(poolHostPanel)
  return [poolPlugin]
})
extendPluginDiscovery(async () => {
  const { landscapeHostPanel, landscapePlugin } = await import('@fabrics/plugin-landscape')
  registerEditorHostPanel(landscapeHostPanel)
  return [landscapePlugin]
})
extendPluginDiscovery(async () => {
  const { bathSpaceHostPanel, bathSpacePlugin } = await import('@fabrics/plugin-bath-space')
  registerEditorHostPanel(bathSpaceHostPanel)
  return [bathSpacePlugin]
})
extendPluginDiscovery(async () => {
  const { streetscapeHostPanel, streetscapePlugin } = await import('@fabrics/plugin-streetscape')
  registerEditorHostPanel({
    ...streetscapeHostPanel,
    creator: { name: 'Sudhir Yadav', url: 'https://github.com/sudhir9297' },
  })
  return [streetscapePlugin]
})

loadBuiltins()
void loadExternalPlugins()
// Export IFC : ajouts de Fabrics (M22).
registerFabricsIfcExport()

// Textes de l'interface : le catalogue unique en français est enregistré par `src/i18n/t.ts`
// (ADR 0008, D86). Aucune autre langue n'est chargée (choix de l'utilisateur du 2026-11-18).
