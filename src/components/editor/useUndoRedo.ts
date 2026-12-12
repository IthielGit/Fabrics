import { useCollabStore } from '../../stores/collabStore'
import { useEditorStore } from '../../stores/editorStore'

/**
 * Annuler / rétablir des barres du haut (Visuel et Plan) : un seul historique par projet.
 * En collaboration (M14), seules ses propres modifications ; projet Plan (M18) : historique de la
 * scène ; projet Visuel : historique local.
 */
export function useUndoRedo() {
  const collabActive = useCollabStore((state) => state.active)
  const collabCanUndo = useCollabStore((state) => state.canUndo)
  const collabCanRedo = useCollabStore((state) => state.canRedo)
  const localCanUndo = useEditorStore((state) => state.history.past.length > 0 || state.sceneHistory.canUndo)
  const localCanRedo = useEditorStore((state) => state.history.future.length > 0 || state.sceneHistory.canRedo)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  return {
    canUndo: collabActive ? collabCanUndo : localCanUndo,
    canRedo: collabActive ? collabCanRedo : localCanRedo,
    undo,
    redo,
  }
}
