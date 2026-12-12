import { useSyncExternalStore } from 'react'
import { useCollabStore } from '../../stores/collabStore'
import { useEditorStore } from '../../stores/editorStore'

export interface UndoRedoState {
  canUndo: boolean
  canRedo: boolean
}

/**
 * Ce qu'annuler / rétablir peuvent faire, pour les boutons des barres du haut et pour Ctrl+Z / Ctrl+Y
 * (un seul endroit) : en collaboration (M14), seules ses propres modifications ; projet Plan (M18) :
 * historique de la scène ; projet Visuel : historique local.
 */
export function getUndoRedoState(): UndoRedoState {
  const collab = useCollabStore.getState()
  if (collab.active) return { canUndo: collab.canUndo, canRedo: collab.canRedo }
  const { history, sceneHistory } = useEditorStore.getState()
  return {
    canUndo: history.past.length > 0 || sceneHistory.canUndo,
    canRedo: history.future.length > 0 || sceneHistory.canRedo,
  }
}

/** Appelle `listener` quand l'état d'annuler / rétablir a changé. */
export function subscribeUndoRedo(listener: () => void): () => void {
  let last = undoRedoKey()
  const check = () => {
    const next = undoRedoKey()
    if (next === last) return
    last = next
    listener()
  }
  const offCollab = useCollabStore.subscribe(check)
  const offEditor = useEditorStore.subscribe(check)
  return () => {
    offCollab()
    offEditor()
  }
}

function undoRedoKey(): number {
  const { canUndo, canRedo } = getUndoRedoState()
  return (canUndo ? 1 : 0) + (canRedo ? 2 : 0)
}

export function useUndoRedo() {
  const key = useSyncExternalStore(subscribeUndoRedo, undoRedoKey)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  return { canUndo: (key & 1) !== 0, canRedo: (key & 2) !== 0, undo, redo }
}
