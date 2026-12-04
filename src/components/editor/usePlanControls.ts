import { useDeferredValue, useMemo } from 'react'
import { planControls, type ControlItem } from '../../features/measurements/controls'
import { computeBuildingMeasurements } from '../../features/measurements/measurements'
import { useEditorStore } from '../../stores/editorStore'
import { useProjectEstimate } from '../pricing/useProjectEstimate'

/**
 * Points de l'onglet « Contrôles » du plan ouvert (M24, 24.1), recalculés juste après chaque
 * modification. Partagé par l'onglet et par le guide pas à pas (qui y voit quand un point a disparu).
 */
export function usePlanControls(levelId: string | null = null): ControlItem[] {
  const isPlan = useEditorStore((state) => state.project?.kind === 'plan')
  const elements = useEditorStore((state) => state.project?.document.elements)
  const levels = useEditorStore((state) => state.project?.document.levels)
  const pascalQuantities = useEditorStore((state) => state.project?.document.pascalQuantities)
  const dqe = useProjectEstimate()
  const estimate = dqe.live?.estimate ?? null

  // Recalculé un peu après la frappe : le contrôle ne ralentit pas le glissement d'un mur.
  const deferredElements = useDeferredValue(elements)
  return useMemo(() => {
    if (!isPlan || !deferredElements) return []
    const document = { elements: deferredElements, levels, pascalQuantities }
    return planControls({ document, building: computeBuildingMeasurements(document), levelId, estimate })
  }, [isPlan, deferredElements, levels, pascalQuantities, levelId, estimate])
}
