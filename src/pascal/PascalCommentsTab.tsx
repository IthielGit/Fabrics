import { useViewer } from '@fabrics/viewer'
import { InlineCommentComposer } from '../components/editor/CommentComposerOverlay'
import CommentsPanel from '../components/editor/CommentsPanel'
import { commentDraftTarget } from '../features/scene/commentDraft'
import { useCommentsStore } from '../stores/commentsStore'
import { useEditorStore } from '../stores/editorStore'
import { getActivePlanLevelId } from './planLevel'

/** Ouvre un brouillon de commentaire sur l'objet sélectionné dans Pascal (ou au milieu du plan). */
function openDraftFromPascalSelection(): void {
  const { project } = useEditorStore.getState()
  if (!project) return
  const selected = useViewer.getState().selection.selectedIds[0] ?? null
  useCommentsStore.getState().openDraft(commentDraftTarget(project.document, selected, getActivePlanLevelId()))
}

/** Onglet « Commentaires » de l'éditeur de Pascal (M19 A2c) : liste, fils, réponses, nouveau commentaire. */
export default function PascalCommentsTab() {
  return (
    <div className="fabrics-on-dark h-full min-h-0 overflow-y-auto">
      <CommentsPanel onNew={openDraftFromPascalSelection} composer={<InlineCommentComposer />} />
    </div>
  )
}
