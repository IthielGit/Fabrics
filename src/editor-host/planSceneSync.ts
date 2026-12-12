import { useScene } from '@fabrics/core'
import {
  applySceneGraphToEditor,
  getSavedSceneDocument,
  installHistoryCommandDelegate,
  subscribeSceneCommits,
  type HistoryCommandResult,
  type SceneGraph,
} from '@fabrics/editor'
import { useEffect } from 'react'
import type { PlanScene } from '../features/scene/sceneTypes'
import { onBeforeAutosaveFlush } from '../components/editor/useAutosave'
import { getUndoRedoState, subscribeUndoRedo } from '../components/editor/useUndoRedo'
import { pushPlanScene, useEditorStore } from '../stores/editorStore'

/**
 * Éditeur du plan ↔ scène du projet (M24 bis U7, C3 et C10) : un seul historique et un seul
 * enregistrement.
 *
 * - Chaque geste validé dans l'éditeur (`subscribeSceneCommits`, origine `local`) est écrit tout de suite
 *   dans la scène du projet : une étape d'annulation par geste dans l'historique unique (`Y.UndoManager`
 *   de `SceneBinding`, ADR 0005), et l'enregistrement automatique de Fabrics (1 s) est le seul délai
 *   jusqu'au serveur.
 * - Annuler / rétablir de l'éditeur (Ctrl+Z, Ctrl+Y, boutons) passent par cet historique
 *   (`installHistoryCommandDelegate`) : en collaboration, on ne défait que ses propres gestes.
 * - Une scène venue d'ailleurs (annuler, autre personne, version restaurée) est appliquée à l'éditeur sans
 *   être réécrite comme un nouveau geste (sinon « rétablir » serait perdu).
 */

/** Nœuds de l'éditeur juste après une scène appliquée par l'application : rien à réécrire tant qu'ils n'ont pas changé. */
let appliedNodes: unknown = null
/** Scène écrite par l'éditeur ou appliquée à lui : ignorée quand elle revient par le store. */
let ownScene: PlanScene | null = null
let applying = false
let pushTimer: ReturnType<typeof setTimeout> | null = null

function toPlanScene(graph: SceneGraph): PlanScene {
  return {
    nodes: graph.nodes as PlanScene['nodes'],
    rootNodeIds: [...graph.rootNodeIds],
  }
}

/** Pendant un geste (glisser, tracé en cours), l'éditeur suspend son historique : on attend la fin. */
function editorIdle(): boolean {
  return useScene.temporal.getState().isTracking
}

/** Écrit la scène de l'éditeur dans celle du projet, si elle a changé depuis la dernière application. */
export function writeEditorScene(graph: SceneGraph = getSavedSceneDocument()): void {
  if (applying || useScene.getState().nodes === appliedNodes) return
  const scene = toPlanScene(graph)
  ownScene = scene
  pushPlanScene(scene)
}

function flushPendingWrite(): void {
  if (!pushTimer) return
  clearTimeout(pushTimer)
  pushTimer = null
  if (editorIdle()) writeEditorScene()
}

/** Scène du projet → éditeur, sans en faire un geste de l'éditeur. */
function applyToEditor(scene: PlanScene): void {
  ownScene = scene
  applying = true
  try {
    applySceneGraphToEditor(scene as unknown as SceneGraph)
  } finally {
    applying = false
  }
  appliedNodes = useScene.getState().nodes
}

/** Scène à charger dans l'éditeur à l'ouverture. */
export function sceneForEditor(): SceneGraph | null {
  const scene = useEditorStore.getState().project?.scene ?? null
  ownScene = scene
  return scene as unknown as SceneGraph | null
}

/** Enregistrement de l'éditeur (filet de sécurité et sortie de page) : même écriture, hors geste. */
export async function saveFromEditor(graph: SceneGraph): Promise<void> {
  if (editorIdle()) writeEditorScene(graph)
}

function historyResult(run: () => void, available: boolean): HistoryCommandResult {
  if (!available) return { kind: 'empty' }
  run()
  return { kind: 'applied', persistence: 'local' }
}

/** Démarre les échanges éditeur ↔ scène du projet ouvert ; rend la fonction qui les arrête. */
export function startPlanSceneSync(): () => void {
  const offCommits = subscribeSceneCommits((commit) => {
    if (commit.origin !== 'local' || applying) return
    if (pushTimer) clearTimeout(pushTimer)
    // Après la validation complète (écritures dérivées comprises), en dehors du geste.
    pushTimer = setTimeout(() => {
      pushTimer = null
      if (editorIdle()) writeEditorScene()
    }, 0)
  })

  const offScene = useEditorStore.subscribe((state, previous) => {
    const scene = state.project?.scene
    if (!scene || scene === previous.project?.scene || scene === ownScene) return
    applyToEditor(scene)
  })

  // Même état que les boutons Annuler / Rétablir : en collaboration, l'historique est celui de la
  // session partagée (sans quoi Ctrl+Z ne faisait rien une fois connecté).
  const offHistory = installHistoryCommandDelegate({
    getState: () => ({
      ...getUndoRedoState(),
      mode: 'standalone',
      status: 'ready',
    }),
    undo: () => {
      flushPendingWrite()
      return historyResult(() => useEditorStore.getState().undo(), getUndoRedoState().canUndo)
    },
    redo: () => {
      flushPendingWrite()
      return historyResult(() => useEditorStore.getState().redo(), getUndoRedoState().canRedo)
    },
    subscribe: subscribeUndoRedo,
  })

  // En partant (onglet caché ou fermé), le geste en attente est écrit avant l'enregistrement.
  const offFlush = onBeforeAutosaveFlush(flushPendingWrite)

  return () => {
    flushPendingWrite()
    offFlush()
    offCommits()
    offScene()
    offHistory()
    appliedNodes = null
    ownScene = null
  }
}

export function usePlanSceneSync(enabled: boolean): void {
  useEffect(() => (enabled ? startPlanSceneSync() : undefined), [enabled])
}
