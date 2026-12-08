import { useMemo } from 'react'
import { sheetView, type SheetTab, type SheetView } from '../../features/sheets/sheetViews'
import { useLevelPlanSymbols } from '../../pascal/useLevelPlanSymbols'
import { useRoofPlans } from '../../pascal/useRoofPlans'
import { useEditorStore } from '../../stores/editorStore'
import { useViewsStore } from '../../stores/viewsStore'
import type { SectionLineElement } from '../../types/document'
import { useBuildingModel } from '../viewer3d/useBuildingModel'

const NO_SECTIONS: readonly SectionLineElement[] = []

/**
 * Dessin d'une vue du plan ouvert (M24 bis, U6) : le même pour l'écran Vues, ses feuilles PDF et les
 * exports PNG, JPG et PDF de l'éditeur. Une seule fabrique de dessin, lue dans la scène.
 */
export function useSheetView(tab: SheetTab, sections: readonly SectionLineElement[] = NO_SECTIONS): SheetView {
  const model = useBuildingModel(undefined)
  const levels = useEditorStore((state) => state.project?.document.levels)
  const plan = useEditorStore((state) => state.project?.document.plan)
  const elements = useEditorStore((state) => state.project?.document.elements)
  const pascalQuantities = useEditorStore((state) => state.project?.document.pascalQuantities)
  const sheetDimensioning = useViewsStore((state) => state.sheetDimensioning)
  const roofAreas = useViewsStore((state) => state.roofAreas)
  // Escaliers, mobilier et toitures dessinés avec la géométrie de plan de la scène (ADR 0007).
  const levelSymbols = useLevelPlanSymbols()
  const roofPlans = useRoofPlans()

  return useMemo(
    () =>
      sheetView(tab, {
        model,
        document: { elements: elements ?? [], levels: levels ?? [], plan, pascalQuantities },
        sections,
        levelSymbols,
        roofPlans,
        sheetDimensioning,
        roofAreas,
      }),
    [tab, sections, model, levels, plan, elements, sheetDimensioning, levelSymbols, roofPlans, roofAreas, pascalQuantities],
  )
}
