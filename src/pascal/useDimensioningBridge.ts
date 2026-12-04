import { useFloorplanAnnotationVisibility, useFloorplanMode } from '@pascal-app/editor'
import { useEffect } from 'react'
import {
  DEFAULT_PLAN_DIMENSIONING,
  dimensioningFromPascal,
  pascalDimensionsFor,
  samePascalDimensions,
  type PascalDimensionState,
} from '../features/dimensioning/pascalDimensioning'
import { useEditorStore } from '../stores/editorStore'

function readPascal(): PascalDimensionState {
  const { mode } = useFloorplanMode.getState()
  const { showDimensions, dimensionDetail, visibility } = useFloorplanAnnotationVisibility.getState()
  return {
    mode,
    showDimensions,
    dimensionDetail,
    visibility: {
      automaticDimensions: visibility.automaticDimensions,
      openingMarks: visibility.openingMarks,
      structuralGrids: visibility.structuralGrids,
    },
  }
}

function writePascal(next: PascalDimensionState): void {
  const current = readPascal()
  if (samePascalDimensions(current, next)) return
  const annotations = useFloorplanAnnotationVisibility.getState()
  if (current.mode !== next.mode) useFloorplanMode.getState().setMode(next.mode)
  if (current.showDimensions !== next.showDimensions) annotations.setShowDimensions(next.showDimensions)
  if (current.dimensionDetail !== next.dimensionDetail) annotations.setDimensionDetail(next.dimensionDetail)
  for (const category of ['automaticDimensions', 'openingMarks', 'structuralGrids'] as const) {
    if (current.visibility[category] !== next.visibility[category]) annotations.setCategory(category, next.visibility[category])
  }
}

/**
 * « Cotation » de Fabrics ↔ plan de Pascal (correction du 2026-11-30). Le sélecteur de la barre du
 * haut règle le mode du plan et ses cotes automatiques ; un changement fait dans Pascal (Affichage →
 * Dimensions, mode du plan) se relit dans le sélecteur. Un plan que Pascal n'a jamais ouvert prend la
 * cotation Technique : ses cotes se voient d'emblée.
 */
export function useDimensioningBridge(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    let syncing = false
    const sync = (run: () => void) => {
      if (syncing) return
      syncing = true
      try {
        run()
      } finally {
        syncing = false
      }
    }
    const fromPascal = () =>
      sync(() => {
        const current = readPascal()
        const mode = dimensioningFromPascal(current)
        const store = useEditorStore.getState()
        if (store.dimensioningMode !== mode) store.setDimensioningMode(mode)
        // Le détail suit la cotation (un plan Client enregistré avant le 2026-12-04 était complet).
        writePascal(pascalDimensionsFor(mode, current))
      })
    const toPascal = () => sync(() => writePascal(pascalDimensionsFor(useEditorStore.getState().dimensioningMode, readPascal())))

    // Ouverture d'un projet : sa cotation enregistrée par Pascal, sinon Technique.
    const opened = (projectId: string | null) => {
      if (!projectId) return
      const known = projectId in useFloorplanMode.getState().modesByProject
      if (known) fromPascal()
      else
        sync(() => {
          useEditorStore.getState().setDimensioningMode(DEFAULT_PLAN_DIMENSIONING)
          writePascal(pascalDimensionsFor(DEFAULT_PLAN_DIMENSIONING, readPascal()))
        })
    }
    opened(useFloorplanMode.getState().projectId)

    const offMode = useFloorplanMode.subscribe((state, previous) => {
      if (state.projectId !== previous.projectId) opened(state.projectId)
      else if (state.mode !== previous.mode) fromPascal()
    })
    const offAnnotations = useFloorplanAnnotationVisibility.subscribe((state, previous) => {
      if (
        state.showDimensions !== previous.showDimensions ||
        state.dimensionDetail !== previous.dimensionDetail ||
        state.visibility !== previous.visibility
      )
        fromPascal()
    })
    const offFabrics = useEditorStore.subscribe((state, previous) => {
      if (state.dimensioningMode !== previous.dimensioningMode) toPascal()
    })
    return () => {
      offMode()
      offAnnotations()
      offFabrics()
    }
  }, [enabled])
}
