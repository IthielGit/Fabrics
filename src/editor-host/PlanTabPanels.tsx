import { ItemsPanel } from '@fabrics/editor'

/** Le catalogue de Fabrics sans filtres de source ni d'étiquettes, comme dans Fabrics lancé seul. */
export function EditorItemsPanel() {
  return <ItemsPanel showSourceFilter={false} showTagFilters={false} />
}

/** Contenu fourni par Fabrics lui-même (onglets `site` et `settings`) : seul l'identifiant compte. */
export function BuiltInPanel() {
  return null
}
