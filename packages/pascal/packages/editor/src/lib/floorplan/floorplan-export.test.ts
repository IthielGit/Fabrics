import { describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type AnyNodeDefinition,
  type FloorplanGeometry,
  floorplanGeometryMetadata,
  type NodeCategory,
  nodeRegistry,
  registerNode,
} from '@pascal-app/core'
import { z } from 'zod'
import { splitFloorplanOverlay } from '../../components/editor-2d/renderers/floorplan-registry-layer'
import {
  collectFloorplanSchedules,
  filterFloorplanExportOverlay,
  isFloorplanExportAnnotationGeometry,
  isFloorplanNodeInExportScope,
  partitionFloorplanExportOverlay,
  resolveFloorplanExportNodeGeometry,
  resolveFloorplanExportRotationDeg,
  resolveFloorplanExportViewState,
} from './floorplan-export'

describe('filterFloorplanExportOverlay', () => {
  test('preserves annotation metadata while splitting geometry passes', () => {
    const contextualDimension = {
      kind: 'group',
      metadata: floorplanGeometryMetadata({ annotationRole: 'contextual-dimension' }),
      children: [
        {
          kind: 'dimension',
          start: [0, 0],
          end: [2, 0],
          offsetNormal: [0, 1],
          offsetDistance: 0.3,
          extensionOvershoot: 0.08,
          text: '2m',
        },
      ],
    } satisfies FloorplanGeometry

    expect(splitFloorplanOverlay(contextualDimension).overlay).toMatchObject(contextualDimension)
  })

  test('preserves value labels and removes editing handles', () => {
    const label = {
      kind: 'dimension-label',
      appearance: 'outlined',
      cx: 1,
      cy: 0,
      text: '2.00m',
      angle: 0,
    } satisfies FloorplanGeometry
    const overlay = {
      kind: 'group',
      children: [
        label,
        {
          kind: 'endpoint-handle',
          point: [0, 0],
          state: 'idle',
          affordance: 'move-measurement-vertex',
          payload: { vertexIndex: 0 },
        },
      ],
    } satisfies FloorplanGeometry

    expect(filterFloorplanExportOverlay(overlay)).toEqual({
      kind: 'group',
      children: [label],
    })
  })

  test('preserves wall, door, and window shapes used as annotation obstacles', () => {
    const fixedGeometry = {
      kind: 'group',
      children: [
        {
          kind: 'polygon',
          points: [
            [0, 0],
            [4, 0],
            [4, 0.2],
            [0, 0.2],
          ],
          fill: '#374151',
          stroke: '#1f2937',
          metadata: floorplanGeometryMetadata({ annotationObstacle: 'outline' }),
        },
        {
          kind: 'path',
          d: 'M 1 0 A 1 1 0 0 1 2 1',
          fill: 'none',
          stroke: '#64748b',
          metadata: floorplanGeometryMetadata({ annotationObstacle: 'bounds' }),
        },
        {
          kind: 'line',
          x1: 2.5,
          y1: 0,
          x2: 3.5,
          y2: 0,
          stroke: '#1f2937',
          metadata: floorplanGeometryMetadata({ annotationObstacle: 'bounds' }),
        },
        { kind: 'move-handle', point: [2, 0.1] },
      ],
    } satisfies FloorplanGeometry

    const { overlay } = splitFloorplanOverlay(fixedGeometry)
    expect(overlay).not.toBeNull()
    expect(filterFloorplanExportOverlay(overlay!)).toEqual({
      kind: 'group',
      children: fixedGeometry.children.slice(0, 3),
      transform: undefined,
    })
  })

  test('keeps structural obstacles in model bounds while leaving marks as annotations', () => {
    const wall = {
      kind: 'polygon',
      points: [
        [0, 0],
        [4, 0],
        [4, 0.2],
        [0, 0.2],
      ],
      fill: '#374151',
      metadata: floorplanGeometryMetadata({ annotationObstacle: 'outline' }),
    } satisfies FloorplanGeometry
    const openingMark = {
      kind: 'group',
      metadata: floorplanGeometryMetadata({ annotationRole: 'opening-mark' }),
      children: [
        {
          kind: 'rect',
          x: 1,
          y: 1,
          width: 0.4,
          height: 0.2,
          fill: '#ffffff',
          stroke: '#334155',
        },
        { kind: 'text', x: 1.2, y: 1.1, text: 'W01', fontSize: 0.1, upright: true },
      ],
    } satisfies FloorplanGeometry

    expect(
      partitionFloorplanExportOverlay({ kind: 'group', children: [wall, openingMark] }),
    ).toEqual({
      model: { kind: 'group', children: [wall], transform: undefined },
      annotations: { kind: 'group', children: [openingMark], transform: undefined },
    })
  })

  test('moves automatic dimensions embedded in base wall geometry into the PDF annotation layer', () => {
    const wall = {
      kind: 'polygon',
      points: [
        [0, 0],
        [4, 0],
        [4, 0.2],
        [0, 0.2],
      ],
      fill: '#374151',
    } satisfies FloorplanGeometry
    const dimensions = {
      kind: 'dimension-string',
      segments: [{ start: [0, 0], end: [4, 0], text: '4m' }],
      offsetNormal: [0, -1],
      offsetDistance: 1,
      extensionOvershoot: 0.12,
    } satisfies FloorplanGeometry

    expect(
      resolveFloorplanExportNodeGeometry(
        { kind: 'group', children: [wall, dimensions] },
        null,
        false,
      ),
    ).toEqual({
      model: { kind: 'group', children: [wall], transform: undefined },
      annotations: { kind: 'group', children: [dimensions], transform: undefined },
    })
  })
})

describe('floor plan export policy', () => {
  test('uses the live floor-plan formatting profile for metric and imperial dimensions', () => {
    expect(resolveFloorplanExportViewState('metric', 'millimeters')).toMatchObject({
      purpose: 'edit',
      unit: 'metric',
      metricNotation: 'millimeters',
    })
    expect(resolveFloorplanExportViewState('imperial', 'meters')).toMatchObject({
      purpose: 'edit',
      unit: 'imperial',
      metricNotation: 'meters',
    })
  })

  test('keeps annotation-only nodes out of primary model bounds', () => {
    expect(
      isFloorplanExportAnnotationGeometry({
        kind: 'group',
        children: [],
        metadata: { 'pascal:editor/floorplan': { annotationRole: 'measurement' } },
      }),
    ).toBe(true)
    expect(
      isFloorplanExportAnnotationGeometry({
        kind: 'group',
        children: [],
        metadata: { 'pascal:editor/floorplan': { annotationRole: 'manual-dimension' } },
      }),
    ).toBe(true)
    expect(isFloorplanExportAnnotationGeometry({ kind: 'polygon', points: [] })).toBe(false)
  })

  test('matches the current floor-plan rotation instead of forcing north-up', () => {
    expect(resolveFloorplanExportRotationDeg(Math.PI / 6, Math.PI / 2)).toBeCloseTo(60, 8)
  })
})

describe('isFloorplanNodeInExportScope', () => {
  const definition = (category?: NodeCategory) => ({ category })

  test('includes structure-category nodes under structure and full', () => {
    expect(isFloorplanNodeInExportScope(definition('structure'), 'structure')).toBe(true)
    expect(isFloorplanNodeInExportScope(definition('structure'), 'full')).toBe(true)
  })

  test('excludes utility-category nodes under structure', () => {
    expect(isFloorplanNodeInExportScope(definition('utility'), 'full')).toBe(true)
    expect(isFloorplanNodeInExportScope(definition('utility'), 'structure')).toBe(false)
  })

  test('includes furnish-category nodes only under full', () => {
    expect(isFloorplanNodeInExportScope(definition('furnish'), 'full')).toBe(true)
    expect(isFloorplanNodeInExportScope(definition('furnish'), 'structure')).toBe(false)
  })

  test('includes analysis and site-category nodes only under full', () => {
    for (const category of ['analysis', 'site'] as const) {
      expect(isFloorplanNodeInExportScope(definition(category), 'full')).toBe(true)
      expect(isFloorplanNodeInExportScope(definition(category), 'structure')).toBe(false)
    }
  })

  test('excludes nodes with no category except under full', () => {
    expect(isFloorplanNodeInExportScope(definition(undefined), 'full')).toBe(true)
    expect(isFloorplanNodeInExportScope(definition(undefined), 'structure')).toBe(false)
  })

  test('handles an undefined definition like a no-category node', () => {
    expect(isFloorplanNodeInExportScope(undefined, 'full')).toBe(true)
    expect(isFloorplanNodeInExportScope(undefined, 'structure')).toBe(false)
  })
})

describe('collectFloorplanSchedules', () => {
  test('omits non-structure schedule contributors under structure scope', () => {
    const restoreRegistry = nodeRegistry._snapshot()
    const structureKind = 'test:structure-schedule'
    const siteKind = 'test:site-schedule'
    const levelId = 'level_schedules' as AnyNode['id']
    const structureNodeId = 'structure_scheduled' as AnyNode['id']
    const siteNodeId = 'site_scheduled' as AnyNode['id']

    const scheduleFor = (title: string) => ({
      id: title.toLowerCase(),
      title,
      columns: [{ key: 'id', label: 'ID' }],
      rows: [{ id: 'row', cells: { id: '1' } }],
    })

    try {
      nodeRegistry._reset()
      registerNode({
        kind: structureKind,
        schemaVersion: 1,
        schema: z.object({ type: z.literal(structureKind) }) as never,
        category: 'structure',
        defaults: () => ({}) as never,
        capabilities: {},
        extensions: {
          'pascal:editor/floorplan': {
            schedule: () => scheduleFor('Doors'),
          },
        },
      } as AnyNodeDefinition)
      registerNode({
        kind: siteKind,
        schemaVersion: 1,
        schema: z.object({ type: z.literal(siteKind) }) as never,
        category: 'site',
        defaults: () => ({}) as never,
        capabilities: {},
        extensions: {
          'pascal:editor/floorplan': {
            schedule: () => scheduleFor('Rooms'),
          },
        },
      } as AnyNodeDefinition)

      const nodes = {
        [levelId]: {
          id: levelId,
          type: 'level',
          visible: true,
          children: [structureNodeId, siteNodeId],
        },
        [structureNodeId]: {
          id: structureNodeId,
          type: structureKind,
          visible: true,
        },
        [siteNodeId]: {
          id: siteNodeId,
          type: siteKind,
          visible: true,
        },
      } as unknown as Record<string, AnyNode>

      const full = collectFloorplanSchedules(nodes, levelId, 'metric', 'full')
      expect(full.map((schedule) => schedule.title).sort()).toEqual(['Doors', 'Rooms'])

      const structure = collectFloorplanSchedules(nodes, levelId, 'metric', 'structure')
      expect(structure.map((schedule) => schedule.title)).toEqual(['Doors'])
    } finally {
      restoreRegistry()
    }
  })
})
