import { useFloorplanAnnotationVisibility, useFloorplanHostLayer, useFloorplanMode } from '@fabrics/editor'
import { useEffect } from 'react'
import {
  DEFAULT_PLAN_DIMENSIONING,
  dimensioningFromScene,
  sceneDimensionsFor,
  sameSceneDimensions,
  type SceneDimensionState,
} from '../features/dimensioning/sceneDimensioning'
import { useEditorStore } from '../stores/editorStore'
import PlanDimensionsLayer from './PlanDimensionsLayer'

function readScene(): SceneDimensionState {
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

function writeScene(next: SceneDimensionState): void {
  const current = readScene()
  if (sameSceneDimensions(current, next)) return
  const annotations = useFloorplanAnnotationVisibility.getState()
  if (current.mode !== next.mode) useFloorplanMode.getState().setMode(next.mode)
  if (current.showDimensions !== next.showDimensions) annotations.setShowDimensions(next.showDimensions)
  if (current.dimensionDetail !== next.dimensionDetail) annotations.setDimensionDetail(next.dimensionDetail)
  for (const category of ['automaticDimensions', 'openingMarks', 'structuralGrids'] as const) {
    if (current.visibility[category] !== next.visibility[category]) annotations.setCategory(category, next.visibility[category])
  }
}

/**
 * « Cotation » de Fabrics ↔ plan de l'éditeur (correction du 2026-11-30). Le sélecteur de la barre du
 * haut règle le mode du plan et les cotes du moteur de Fabrics (U6, A3) ; un changement fait dans l'éditeur (Affichage →
 * Dimensions, mode du plan) se relit dans le sélecteur. Chaque plan s'ouvre en cotation Client
 * (2026-12-04).
 */
export function useDimensioningBridge(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    // Cotes automatiques et repères des ouvertures : dessinés par le moteur de Fabrics (M24 bis U6, A3).
    useFloorplanHostLayer.getState().setLayer(PlanDimensionsLayer)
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
    const fromScene = () =>
      sync(() => {
        const current = readScene()
        const store = useEditorStore.getState()
        const mode = dimensioningFromScene(current, store.dimensioningMode)
        if (store.dimensioningMode !== mode) store.setDimensioningMode(mode)
        // Le détail suit la cotation (un plan Client enregistré avant le 2026-12-04 était complet).
        writeScene(sceneDimensionsFor(mode, current))
      })
    const toScene = () => sync(() => writeScene(sceneDimensionsFor(useEditorStore.getState().dimensioningMode, readScene())))

    // Ouverture d'un projet : toujours en cotation Client (la vue par défaut, 2026-12-04).
    const opened = (projectId: string | null) => {
      if (!projectId) return
      sync(() => {
        useEditorStore.getState().setDimensioningMode(DEFAULT_PLAN_DIMENSIONING)
        writeScene(sceneDimensionsFor(DEFAULT_PLAN_DIMENSIONING, readScene()))
      })
    }
    opened(useFloorplanMode.getState().projectId)

    const offMode = useFloorplanMode.subscribe((state, previous) => {
      if (state.projectId !== previous.projectId) opened(state.projectId)
      else if (state.mode !== previous.mode) fromScene()
    })
    const offAnnotations = useFloorplanAnnotationVisibility.subscribe((state, previous) => {
      if (
        state.showDimensions !== previous.showDimensions ||
        state.dimensionDetail !== previous.dimensionDetail ||
        state.visibility !== previous.visibility
      )
        fromScene()
    })
    const offFabrics = useEditorStore.subscribe((state, previous) => {
      if (state.dimensioningMode !== previous.dimensioningMode) toScene()
    })
    return () => {
      useFloorplanHostLayer.getState().setLayer(null)
      offMode()
      offAnnotations()
      offFabrics()
    }
  }, [enabled])
}
