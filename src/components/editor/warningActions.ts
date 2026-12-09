import { warningFocusBox } from '../../features/measurements/warningFocus'
import type { MetresWarning } from '../../features/measurements/warnings'
import { t } from '../../i18n/t'
import { withRoomOutline, withWallPointMoved } from '../../features/scene/sceneEdits'
import { getActivePlanLevelId } from '../../editor-host/planLevel'
import { editPlanScene, useEditorStore } from '../../stores/editorStore'
import { metresWarningTargets } from './metresWarningText'

/** Zone d'un point en mm de plan (pour le cadrage de l'éditeur Fabrics). */
export type PlanFocusBox = { minX: number; minY: number; maxX: number; maxY: number }
type PlanFocusHost = (targets: readonly string[], levelId: string | null, box: PlanFocusBox | null) => void
let planFocusHost: PlanFocusHost | null = null

/**
 * L'éditeur Fabrics se déclare ici (correction du 2026-11-30) : « Voir sur le plan » y sélectionne les
 * nœuds et cadre sa vue, en plus de la sélection de Fabrics. Rend la fonction qui le retire.
 */
export function setPlanFocusHost(host: PlanFocusHost): () => void {
  planFocusHost = host
  return () => {
    if (planFocusHost === host) planFocusHost = null
  }
}

/** Affiche le niveau, sélectionne l'élément et cadre l'éditeur du plan sur la zone. */
export function focusWarning(warning: MetresWarning): void {
  const state = useEditorStore.getState()
  const elements = state.project?.document.elements
  if (!elements || !state.project) return
  const targets = metresWarningTargets(warning)
  state.setSelection(targets)
  const box = warningFocusBox(warning, targets, elements)
  const levelId = 'levelId' in warning ? warning.levelId : getActivePlanLevelId()
  planFocusHost?.(targets, levelId ?? null, box ? { minX: box.x, minY: box.y, maxX: box.x + box.width, maxY: box.y + box.height } : null)
}

/** Vrai si le point propose une correction sûre (raccorder deux murs, ajuster une pièce aux murs). */
export function canFixWarning(warning: MetresWarning): boolean {
  return 'fix' in warning && Boolean(warning.fix)
}

/** Libellé du bouton de correction et son infobulle. */
export function fixButtonText(warning: MetresWarning): { label: string; hint: string } {
  if (warning.kind === 'wallGap') return { label: t('measurements.warnings.fixGap'), hint: t('measurements.warnings.fixGapHint') }
  if (warning.kind === 'coverageGap' || warning.kind === 'coverageOverflow') return { label: t('measurements.warnings.fixRoom'), hint: t('measurements.warnings.fixRoomHint') }
  return { label: t('measurements.warnings.fixOverlap'), hint: t('measurements.warnings.fixOverlapHint') }
}

/** Applique la correction proposée (annulable avec Ctrl+Z) ; le contrôle se recalcule tout seul. */
export function fixWarning(warning: MetresWarning): void {
  const state = useEditorStore.getState()
  if (warning.kind === 'coverageGap' || warning.kind === 'coverageOverflow') {
    const fix = warning.fix
    if (!fix) return
    // La correction est écrite dans la scène du plan (U5a).
    editPlanScene((scene) => withRoomOutline(scene, fix.roomId, fix.points))
    state.setNotice(t('measurements.warnings.roomFixed'), 'success')
    return
  }
  if (warning.kind !== 'wallGap' && warning.kind !== 'wallOverlap') return
  const { fix } = warning
  if (!fix) return
  editPlanScene((scene) => withWallPointMoved(scene, fix.wallId, fix.pointIndex, fix.to))
  state.setNotice(t('measurements.warnings.fixed'), 'success')
}
