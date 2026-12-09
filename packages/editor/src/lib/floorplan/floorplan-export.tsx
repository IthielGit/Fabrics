import {
  FLOORPLAN_VIEW_ROTATION_DEG,
  type FloorplanDimensionDetail,
  type FloorplanGeometry,
  type FloorplanMetricNotation,
  type FloorplanPalette,
  type FloorplanWallDimensionFaces,
  type NodeCategory,
  readFloorplanGeometryMetadata,
} from '@fabrics/core'

/**
 * Floor-plan export helpers shared by the sheet geometry collector
 * (`sheet-export.ts`).
 *
 * Fabrics (M24 bis, U1, A1): Fabrics's pdfkit floor-plan PDF export
 * (`exportFloorplanPdf`) was removed — Fabrics keeps a single plan PDF export,
 * its own (`src/features/export`). Only the headless helpers remain.
 *
 * `scope: 'structure'` keeps only `category === 'structure'` nodes (walls,
 * slabs, ceilings, doors, windows, stairs, columns, roofs…); `'full'` keeps
 * every node that has a floorplan builder and is visible.
 */
export type FloorplanExportScope = 'full' | 'structure'

/**
 * Whether a node belongs in the given export scope. `'full'` short-circuits
 * and admits every node; `'structure'` admits only `structure`-category
 * nodes. An `undefined` definition (unregistered node type) behaves like a
 * node with no category.
 */
export function isFloorplanNodeInExportScope(
  definition: { category?: NodeCategory } | undefined,
  scope: FloorplanExportScope,
): boolean {
  if (scope === 'full') return true
  return definition?.category === 'structure'
}

const NEUTRAL_PALETTE: FloorplanPalette = {
  selectedStroke: '#334155',
  selectedFill: '#ffffff',
  selectedHatch: '#334155',
  wallHoverStroke: '#334155',
  endpointHandleFill: '#ffffff',
  endpointHandleStroke: '#334155',
  endpointHandleHoverStroke: '#334155',
  endpointHandleActiveFill: '#334155',
  endpointHandleActiveStroke: '#334155',
  curveHandleFill: '#ffffff',
  curveHandleStroke: '#334155',
  curveHandleHoverStroke: '#334155',
  measurementStroke: '#334155',
  measurementLabelBackground: '#ffffff',
  measurementLabelText: '#111827',
}

// Neutral view state — no selection / hover. A neutral palette keeps the
// full view state (including unit preference) available to node builders.
const NEUTRAL_VIEW_STATE = {
  selected: false,
  purpose: 'edit',
  highlighted: false,
  hovered: false,
  moving: false,
  palette: NEUTRAL_PALETTE,
} as const

export function resolveFloorplanExportViewState(
  unit: 'metric' | 'imperial',
  metricNotation: FloorplanMetricNotation,
  wallDimensionFaces?: FloorplanWallDimensionFaces,
  automaticDimensions = true,
  dimensionDetail?: FloorplanDimensionDetail,
) {
  return {
    ...NEUTRAL_VIEW_STATE,
    automaticDimensions,
    unit,
    metricNotation,
    wallDimensionFaces,
    dimensionDetail,
  }
}

export function resolveFloorplanExportRotationDeg(
  buildingRotationY: number,
  navigationAzimuth?: number,
): number {
  const userRotationDeg =
    navigationAzimuth === undefined
      ? 0
      : (navigationAzimuth * 180) / Math.PI - FLOORPLAN_VIEW_ROTATION_DEG
  return FLOORPLAN_VIEW_ROTATION_DEG + userRotationDeg - (buildingRotationY * 180) / Math.PI
}

export function filterFloorplanExportOverlay(
  geometry: FloorplanGeometry,
): FloorplanGeometry | null {
  if (FLOORPLAN_EXPORT_EDITING_KINDS.has(geometry.kind)) return null
  if (geometry.kind !== 'group') return geometry

  const children = geometry.children
    .map(filterFloorplanExportOverlay)
    .filter((child): child is FloorplanGeometry => child !== null)
  if (children.length === 0) return null
  return { ...geometry, children }
}

const FLOORPLAN_EXPORT_EDITING_KINDS = new Set<FloorplanGeometry['kind']>([
  'endpoint-handle',
  'midpoint-handle',
  'edge-handle',
  'move-handle',
  'move-arrow',
  'rotate-arrow',
])

type FloorplanExportOverlayPartition = {
  model: FloorplanGeometry | null
  annotations: FloorplanGeometry | null
}

export function resolveFloorplanExportNodeGeometry(
  base: FloorplanGeometry | null,
  overlay: FloorplanGeometry | null,
  annotationOnly: boolean,
): FloorplanExportOverlayPartition {
  const combined = combineGeometry(base, overlay)
  if (annotationOnly) return { model: null, annotations: combined }
  return combined ? partitionFloorplanExportOverlay(combined) : { model: null, annotations: null }
}

export function partitionFloorplanExportOverlay(
  geometry: FloorplanGeometry,
): FloorplanExportOverlayPartition {
  if (FLOORPLAN_EXPORT_EDITING_KINDS.has(geometry.kind)) {
    return { model: null, annotations: null }
  }
  if (isFloorplanExportAnnotationGeometry(geometry)) {
    return { model: null, annotations: filterFloorplanExportOverlay(geometry) }
  }
  if (geometry.kind !== 'group') {
    return { model: geometry, annotations: null }
  }

  const modelChildren: FloorplanGeometry[] = []
  const annotationChildren: FloorplanGeometry[] = []
  for (const child of geometry.children) {
    const partition = partitionFloorplanExportOverlay(child)
    if (partition.model) modelChildren.push(partition.model)
    if (partition.annotations) annotationChildren.push(partition.annotations)
  }
  return {
    model:
      modelChildren.length > 0
        ? { kind: 'group', children: modelChildren, transform: geometry.transform }
        : null,
    annotations:
      annotationChildren.length > 0
        ? { kind: 'group', children: annotationChildren, transform: geometry.transform }
        : null,
  }
}

export function isFloorplanExportAnnotationGeometry(geometry: FloorplanGeometry): boolean {
  if (
    geometry.kind === 'text' ||
    geometry.kind === 'dimension' ||
    geometry.kind === 'dimension-string' ||
    geometry.kind === 'dimension-label' ||
    geometry.kind === 'equal-spacing-badge'
  ) {
    return true
  }
  if (readFloorplanGeometryMetadata(geometry).annotationRole) return true
  return false
}

function combineGeometry(
  base: FloorplanGeometry | null,
  overlay: FloorplanGeometry | null,
): FloorplanGeometry | null {
  if (!base) return overlay
  if (!overlay) return base
  return { kind: 'group', children: [base, overlay] }
}
