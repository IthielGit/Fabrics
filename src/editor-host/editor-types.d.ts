// Types minimaux de `@fabrics/editor` (M19 A2). Le paquet est fourni en source TypeScript,
// compilée par Vite ; `paths` (tsconfig.app.json) envoie ici tout import de ce nom, pour que `tsc`
// ne parcoure pas son code avec les réglages stricts de Fabrics (ADR 0002 § 5).
import type { ComponentType, ReactNode } from 'react'

export interface SceneGraph {
  nodes: Record<string, unknown>
  rootNodeIds: string[]
}

export interface EditorProps {
  layoutVersion?: 'v1' | 'v2'
  navbarSlot?: ReactNode
  onLoad?: () => Promise<SceneGraph | null>
  onSave?: (graph: SceneGraph, options?: { keepalive?: boolean }) => Promise<void>
  projectId?: string
  projectName?: string
  [key: string]: unknown
}

export declare const Editor: ComponentType<EditorProps>
export declare function applySceneGraphToEditor(graph: SceneGraph): void
export declare function showSidebarPanel(id: string): void
export declare function registerEditorHostPanel(panel: { id: string; [key: string]: unknown }): void
/** Quantités de pièce de l'inspecteur, en m², m et m³ (`lib/room-quantities-source.ts`). */
export interface RoomQuantities {
  area: number
  perimeter: number
  floorArea: number
  volume: number | null
}
export declare function setRoomQuantitiesSource(source: ((zoneId: string | null) => RoomQuantities | null) | null): void
export declare const ItemsPanel: ComponentType<{ showSourceFilter?: boolean; showTagFilters?: boolean }>
export declare const MaterialPaintPanel: ComponentType
export declare const useEditor: {
  getState(): {
    mode: string
    setMode(mode: string): void
    setPhase(phase: string): void
    armMaterialPaint(): void
    /** Export d'un modèle depuis la vue 3D ; `null` tant que la vue 3D n'est pas montée. */
    modelExport:
      | ((
          format: 'ifc',
          options?: { projectName?: string; download?: boolean },
        ) => Promise<{ blob: Blob; filename: string; warnings?: readonly string[] } | null>)
      | null
  }
}

/** Ajouts de l'application hôte à tout export IFC de l'éditeur (M22). */
export type IfcExportHost = (nodes: Record<string, import('@fabrics/core').AnyNode>) => {
  nodes: Record<string, import('@fabrics/core').AnyNode>
  extensions?: import('@fabrics/ifc-converter/export').IfcExportExtensions
  excludedNodeTypes?: readonly string[]
  warnings?: (
    summary: import('@fabrics/ifc-converter/export').IfcExportSummary,
    missing: import('@fabrics/ifc-converter/export').IfcExportSkip[],
  ) => string[]
}
export declare function setIfcExportHost(host: IfcExportHost | null): void

/** Géométrie de plan d'un niveau, sans interface (M20 20.1a, ADR 0007 : escaliers et mobilier sur les feuilles). */
export interface SheetGeometryEntry {
  id: string
  type: string
  model: import('@fabrics/core').FloorplanGeometry | null
  annotations: import('@fabrics/core').FloorplanGeometry | null
}
export declare function collectSheetGeometry(options: {
  nodes: Record<string, import('@fabrics/core').AnyNode>
  levelId: import('@fabrics/core').AnyNodeId
  drawingType: 'floor-plan' | 'site-plan' | 'foundation-plan' | 'reflected-ceiling-plan' | 'roof-plan'
  annotationVisibility: Record<string, boolean>
  accept?: (node: import('@fabrics/core').AnyNode, category: string | undefined) => boolean
  unit?: 'metric' | 'imperial'
  metricNotation?: 'meters' | 'centimeters' | 'millimeters'
}): SheetGeometryEntry[]

/** Mode du plan de Fabrics (« Par défaut » cache les cotes automatiques), par projet. */
export interface FloorplanModeState {
  mode: 'default' | 'expert'
  projectId: string | null
  modesByProject: Record<string, 'default' | 'expert'>
  setMode(mode: 'default' | 'expert'): void
}
export declare const useFloorplanMode: {
  getState(): FloorplanModeState
  subscribe(listener: (state: FloorplanModeState, previous: FloorplanModeState) => void): () => void
}
/** Affichage → Dimensions, et catégories d'annotations du mode Expert. */
export interface FloorplanAnnotationVisibilityState {
  showDimensions: boolean
  /** Détail des cotes automatiques (ajout Fabrics du 2026-12-04) : toutes les chaînes ou cotes totales. */
  dimensionDetail: 'complete' | 'overall'
  visibility: Record<
    | 'automaticDimensions'
    | 'contextualDimensions'
    | 'manualDimensions'
    | 'measurements'
    | 'openingMarks'
    | 'structuralGrids'
    | 'roomLabels'
    | 'roomDetails'
    | 'roofPlan'
    | 'stairAnnotations',
    boolean
  >
  setShowDimensions(shown: boolean): void
  setDimensionDetail(detail: 'complete' | 'overall'): void
  setCategory(category: keyof FloorplanAnnotationVisibilityState['visibility'], visible: boolean): void
}
export declare const useFloorplanAnnotationVisibility: {
  getState(): FloorplanAnnotationVisibilityState
  subscribe(
    listener: (state: FloorplanAnnotationVisibilityState, previous: FloorplanAnnotationVisibilityState) => void,
  ): () => void
}

/** Calque de l'application dessiné sur le plan du niveau, en mètres du plan (M24 bis U6, A3). */
export interface FloorplanHostLayerProps {
  levelId: string | null
}
export declare const useFloorplanHostLayer: {
  getState(): { setLayer(layer: ComponentType<FloorplanHostLayerProps> | null): void }
}

/** Scène enregistrable de l'éditeur (sans l'objet en cours de pose). */
export declare function getSavedSceneDocument(): SceneGraph
/** Un geste validé de l'éditeur (`origin: 'local'`), une scène chargée ou venue de l'application. */
export declare function subscribeSceneCommits(listener: (commit: { origin: 'local' | 'load' | 'host' }) => void): () => void
export type HistoryCommandResult =
  | { kind: 'applied'; persistence: 'local' | 'queued' }
  | { kind: 'empty' }
  | { kind: 'unavailable' }
/** Historique confié à l'application : annuler / rétablir de l'éditeur passent par lui (M24 bis U7). */
export declare function installHistoryCommandDelegate(delegate: {
  getState: () => {
    canRedo: boolean
    canUndo: boolean
    mode: 'collaborative' | 'standalone'
    status: 'offline' | 'ready' | 'syncing' | 'unavailable'
  }
  redo: () => HistoryCommandResult
  subscribe: (listener: () => void) => () => void
  undo: () => HistoryCommandResult
}): () => void
