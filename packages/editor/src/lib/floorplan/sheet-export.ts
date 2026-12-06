'use client'

/**
 * Sheets — headless geometry collection.
 *
 * `collectSheetGeometry` re-runs the registry-driven floor-plan pipeline
 * (`def.floorplan(node, ctx)`) headlessly for one level, with a per-viewport
 * annotation-visibility record and category filter instead of the live
 * editor's global one. It returns the same `FloorplanGeometry` trees the 2D
 * editor draws, so a sheet viewport and the 2D editor cannot drift.
 *
 * Fabrics (M24 bis, U1, A1): Pascal's pdfkit multi-sheet PDF writer
 * (`exportSheetsToPdf`) was removed — Fabrics keeps a single plan PDF export,
 * its own (`src/features/export`).
 *
 * This module owns no layout opinions — the caller builds the pages.
 */
import type {
  AnyNode,
  AnyNodeId,
  ConstructionDrawingType,
  FloorplanGeometry,
  LiveNodeOverrides,
} from '@pascal-app/core'
import {
  type FloorplanMetricNotation,
  nodeRegistry,
  resolveBuildingForLevel,
} from '@pascal-app/core'
import {
  buildContext,
  collectFloorplanLinkedLevelNodes,
  floorplanLayerRank,
  getFloorplanLevelData,
  isFloorplanNodeVisible,
  splitFloorplanOverlay,
} from '../../components/editor-2d/renderers/floorplan-registry-layer'
import {
  type FloorplanAnnotationVisibility,
  filterFloorplanAnnotationGeometry,
} from './annotation-visibility'
import { resolveNodeForDrawingType } from './drawing-coordination'
import {
  collectFloorplanSchedules,
  filterFloorplanExportOverlay,
  isFloorplanExportAnnotationGeometry,
  resolveFloorplanExportNodeGeometry,
  resolveFloorplanExportRotationDeg,
  resolveFloorplanExportViewState,
} from './floorplan-export'

/**
 * The schedules the kinds on a level contribute
 * (`def.extensions['pascal:editor/floorplan'].schedule`). Re-exported here so
 * a sheet's schedule viewport prints the SAME marks the plan's mark bubbles
 * do — both come from `resolveOpeningMarks` in `@pascal-app/nodes`. A sheet
 * passes `{ drafting: true }` so its schedules number like its drafted tags.
 */
export { collectFloorplanSchedules }

export type SheetGeometryEntry = {
  id: AnyNodeId
  type: string
  model: FloorplanGeometry | null
  annotations: FloorplanGeometry | null
}

export type SheetGeometryOptions = {
  nodes: Record<string, AnyNode>
  levelId: AnyNodeId
  drawingType: ConstructionDrawingType
  annotationVisibility: FloorplanAnnotationVisibility
  /** Return false to leave a node out of this viewport (the layer switches). */
  accept?: (node: AnyNode, category: string | undefined) => boolean
  unit?: 'metric' | 'imperial'
  metricNotation?: FloorplanMetricNotation
}

/**
 * The geometry one plan viewport shows. Level-local metres, unrotated — the
 * caller applies `resolveSheetRotationDeg` when it places the drawing.
 */
export function collectSheetGeometry(options: SheetGeometryOptions): SheetGeometryEntry[] {
  const {
    nodes,
    levelId,
    drawingType,
    annotationVisibility,
    accept,
    unit = 'imperial',
    metricNotation = 'meters',
  } = options
  const noLiveOverrides = new Map<string, LiveNodeOverrides>()
  const levelNodeIdsByType = new Map<string, AnyNodeId[]>()
  const entries: { id: AnyNodeId; node: AnyNode; parentOverride?: AnyNode }[] = []

  const keep = (node: AnyNode): boolean => {
    const def = nodeRegistry.get(node.type)
    if (!def?.floorplan) return false
    if (!isFloorplanNodeVisible(node)) return false
    return accept ? accept(node, def.category) : true
  }

  const visit = (id: AnyNodeId) => {
    const node = nodes[id]
    if (!node) return
    const def = nodeRegistry.get(node.type)
    if (def?.computeFloorplanLevelData) {
      const ids = levelNodeIdsByType.get(node.type)
      if (ids) ids.push(id)
      else levelNodeIdsByType.set(node.type, [id])
    }
    if (keep(node)) {
      const drawingNode = resolveNodeForDrawingType(node, nodes, drawingType)
      if (drawingNode) entries.push({ id, node: drawingNode })
    }
    const childIds = (node as { children?: AnyNodeId[] }).children
    if (Array.isArray(childIds)) for (const cid of childIds) visit(cid)
  }
  visit(levelId)

  const activeLevelNode = nodes[levelId]
  if (activeLevelNode) {
    const collectedIds = new Set(entries.map((entry) => entry.id))
    for (const linked of collectFloorplanLinkedLevelNodes(nodes, levelId, collectedIds)) {
      if (!keep(linked.node)) continue
      const drawingNode = resolveNodeForDrawingType(linked.node, nodes, drawingType)
      if (drawingNode) {
        entries.push({ id: linked.id, node: drawingNode, parentOverride: activeLevelNode })
      }
    }
  }

  entries.sort((a, b) => floorplanLayerRank(a.node.type) - floorplanLayerRank(b.node.type))

  const levelDataCache = new Map()
  const out: SheetGeometryEntry[] = []
  for (const { id, node, parentOverride } of entries) {
    const builder = nodeRegistry.get(node.type)?.floorplan
    if (!builder) continue
    const levelData = getFloorplanLevelData(
      node.type,
      nodes,
      noLiveOverrides,
      levelNodeIdsByType,
      levelDataCache,
    )
    const viewState = {
      ...resolveFloorplanExportViewState(
        unit,
        metricNotation,
        undefined,
        annotationVisibility.automaticDimensions,
      ),
      // Sheets are documents, not the editing surface: kinds that vary their
      // marks / label chrome by purpose draw their document form.
      purpose: 'document' as const,
      // …and they are drafted: fixtures as labelled linework, furniture as
      // light outlines, no raster sprites (`FloorplanContextExtension.drafting`).
      drafting: true,
    }
    const baseContext = buildContext(node, nodes, viewState, levelData)
    const ctx = parentOverride ? { ...baseContext, parent: parentOverride } : baseContext
    const geometry = builder(node, ctx)
    if (!geometry) continue
    const visible = filterFloorplanAnnotationGeometry(geometry, annotationVisibility)
    if (!visible) continue
    const { base, overlay } = splitFloorplanOverlay(visible)
    const exportOverlay = overlay ? filterFloorplanExportOverlay(overlay) : null
    const annotationOnly = isFloorplanExportAnnotationGeometry(visible)
    const { model, annotations } = resolveFloorplanExportNodeGeometry(
      base,
      exportOverlay,
      annotationOnly,
    )
    if (model || annotations) out.push({ id, type: node.type, model, annotations })
  }
  return out
}

/**
 * Plan rotation for a level: the floor-plan view rotation minus the
 * building's own yaw — the same expression `floorplan-export.tsx` uses, with
 * the live navigation azimuth deliberately left out. A sheet must not change
 * because someone orbited the 3D view.
 */
export function resolveSheetRotationDeg(
  nodes: Record<string, AnyNode>,
  levelId: AnyNodeId,
): number {
  const buildingId = resolveBuildingForLevel(levelId, nodes as Record<AnyNodeId, AnyNode>)
  const building = buildingId ? nodes[buildingId] : undefined
  const buildingRotationY = building?.type === 'building' ? (building.rotation[1] ?? 0) : 0
  return resolveFloorplanExportRotationDeg(buildingRotationY, undefined)
}
