import { applyWallFix } from '../../features/geometry/wallContacts'
import { fitBoxView } from '../../features/geometry/navigation'
import { boxRing, warningFocusBox } from '../../features/measurements/warningFocus'
import type { MetresWarning } from '../../features/measurements/warnings'
import { pxPerUnit } from '../../features/units/scale'
import { fr } from '../../i18n/fr'
import { withRoomOutline, withWallPointMoved } from '../../features/scene/sceneEdits'
import { editPlanScene, useEditorStore } from '../../stores/editorStore'
import { metresWarningTargets } from './metresWarningText'

/** Zone d'un point en mm de plan (pour le cadrage de l'éditeur Pascal). */
export type PlanFocusBox = { minX: number; minY: number; maxX: number; maxY: number }
type PlanFocusHost = (targets: readonly string[], levelId: string | null, box: PlanFocusBox | null) => void
let planFocusHost: PlanFocusHost | null = null

/**
 * L'éditeur Pascal se déclare ici (correction du 2026-11-30) : « Voir sur le plan » y sélectionne les
 * nœuds et cadre sa vue, en plus de la sélection de Fabrics. Rend la fonction qui le retire.
 */
export function setPlanFocusHost(host: PlanFocusHost): () => void {
  planFocusHost = host
  return () => {
    if (planFocusHost === host) planFocusHost = null
  }
}

/** Affiche le niveau, sélectionne l'élément, entoure la zone et centre le plan dessus. */
export function focusWarning(warning: MetresWarning): void {
  const state = useEditorStore.getState()
  const elements = state.project?.document.elements
  if (!elements || !state.project) return
  if ('levelId' in warning && warning.levelId !== state.activeLevelId) state.setActiveLevel(warning.levelId)
  const targets = metresWarningTargets(warning)
  state.setSelection(targets)
  const box = warningFocusBox(warning, targets, elements)
  const levelId = 'levelId' in warning ? warning.levelId : state.activeLevelId
  planFocusHost?.(targets, levelId ?? null, box ? { minX: box.x, minY: box.y, maxX: box.x + box.width, maxY: box.y + box.height } : null)
  if (box && levelId) {
    state.setSurfaceHighlight({
      levelId,
      rings: 'rings' in warning ? warning.rings : [boxRing(box)],
      elements,
    })
    if (state.viewportSize.width > 0) {
      const view = fitBoxView(box, state.viewportSize, pxPerUnit(state.project.document.unit))
      state.setView({ zoom: view.zoom, stagePosition: { x: view.x, y: view.y } })
    }
  } else {
    state.setSurfaceHighlight(null)
  }
}

/** Vrai si le point propose une correction sûre (raccorder deux murs, ajuster une pièce aux murs). */
export function canFixWarning(warning: MetresWarning): boolean {
  return 'fix' in warning && Boolean(warning.fix)
}

/** Libellé du bouton de correction et son infobulle. */
export function fixButtonText(warning: MetresWarning): { label: string; hint: string } {
  const t = fr.measurements.warnings
  if (warning.kind === 'wallGap') return { label: t.fixGap, hint: t.fixGapHint }
  if (warning.kind === 'coverageGap' || warning.kind === 'coverageOverflow') return { label: t.fixRoom, hint: t.fixRoomHint }
  return { label: t.fixOverlap, hint: t.fixOverlapHint }
}

/** Applique la correction proposée (annulable avec Ctrl+Z) ; le contrôle se recalcule tout seul. */
export function fixWarning(warning: MetresWarning): void {
  const state = useEditorStore.getState()
  if (warning.kind === 'coverageGap' || warning.kind === 'coverageOverflow') {
    const fix = warning.fix
    if (!fix) return
    // Projet Plan : la correction est écrite dans la scène (U5a).
    if (state.project?.kind === 'plan') editPlanScene((scene) => withRoomOutline(scene, fix.roomId, fix.points))
    else state.updateElements([fix.roomId], (el) => (el.type === 'room' ? { ...el, points: fix.points } : el))
    state.setNotice(fr.measurements.warnings.roomFixed, 'success')
    return
  }
  if (warning.kind !== 'wallGap' && warning.kind !== 'wallOverlap') return
  const { fix } = warning
  if (!fix) return
  if (state.project?.kind === 'plan') editPlanScene((scene) => withWallPointMoved(scene, fix.wallId, fix.pointIndex, fix.to))
  else state.updateElements([fix.wallId], (el) => (el.type === 'wall' ? applyWallFix(el, fix) : el))
  state.setNotice(fr.measurements.warnings.fixed, 'success')
}
