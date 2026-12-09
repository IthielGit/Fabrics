import { useViewer } from '@fabrics/viewer'
import type { SceneNodeData } from '../features/scene/sceneTypes'
import { useEditorStore } from '../stores/editorStore'
import type { Project } from '../types/document'

/**
 * Niveau actif d'un plan (M24 bis U6, C4) : un seul propriétaire, la sélection de l'éditeur du plan
 * (`useViewer().selection.levelId`). Métrés, contrôles, exports, commentaires et présence lisent ce
 * niveau ici, sous l'identifiant de la lecture du plan (`metadata.fabrics.id` d'un niveau venu d'un
 * ancien fichier, sinon l'identifiant du nœud). Sans niveau choisi, le plus bas.
 */

type Nodes = Readonly<Record<string, SceneNodeData>>

function planIdOf(node: SceneNodeData): string {
  const meta = node.metadata?.fabrics as { id?: unknown } | undefined
  return typeof meta?.id === 'string' ? meta.id : node.id
}

/** Niveau de la lecture du plan pour un nœud de niveau de la scène (le plus bas si inconnu). */
export function planLevelIdOfNode(project: Project | null, nodeId: string | null): string | null {
  const levels = project?.document.levels
  if (!levels || levels.length === 0) return null
  const node = nodeId ? (project?.scene?.nodes as Nodes | undefined)?.[nodeId] : undefined
  const id = node ? planIdOf(node) : nodeId
  return levels.some((level) => level.id === id) ? id : levels[0].id
}

/** Niveau actif du plan ouvert ; `null` pour un Visuel. */
export function getActivePlanLevelId(): string | null {
  return planLevelIdOfNode(useEditorStore.getState().project, useViewer.getState().selection.levelId)
}

/** Niveau actif du plan ouvert, suivi par React. */
export function useActivePlanLevelId(): string | null {
  const nodeId = useViewer((state) => state.selection.levelId)
  return useEditorStore((state) => planLevelIdOfNode(state.project, nodeId))
}

/** Affiche un niveau du plan dans l'éditeur (identifiant de la lecture du plan). */
export function showPlanLevel(levelId: string): void {
  const nodes = useEditorStore.getState().project?.scene?.nodes as Nodes | undefined
  if (!nodes) return
  const node = Object.values(nodes).find((n) => n.type === 'level' && (n.id === levelId || planIdOf(n) === levelId))
  if (!node) return
  const viewer = useViewer.getState()
  if (viewer.selection.levelId === node.id) return
  const buildingId = node.parentId ?? viewer.selection.buildingId
  viewer.setSelection({ buildingId: buildingId as never, levelId: node.id as never, zoneId: null, selectedIds: [] })
}

/** Appelle `listener` à chaque changement de niveau affiché. Rend la fonction qui arrête l'écoute. */
export function onPlanLevelChange(listener: () => void): () => void {
  return useViewer.subscribe((state, previous) => {
    if (state.selection.levelId !== previous.selection.levelId) listener()
  })
}
