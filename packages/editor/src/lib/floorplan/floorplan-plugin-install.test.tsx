import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  type AnyNodeDefinition,
  LevelNode,
  loadPlugin,
  nodeRegistry,
} from '@pascal-app/core'
import { FloorplanPreview } from '@pascal-app/viewer/ui'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'

// Plugin API v1, no-install case: a plugin kind's floor-plan output appears in
// the read-only preview only while the project has the plugin installed.
// (Fabrics: the Pascal PDF export was removed, M24 bis U1 A1.)

const PLUGIN_ID = 'fixture:floorplan'
const KIND = 'fixture:bed'
const LINKED_KIND = 'fixture:shaft'
const MARKER_FILL = '#a09a09'

const level = LevelNode.parse({ id: 'level_plugin_plan', children: ['fxbed_plan'] })
const bed = {
  object: 'node',
  id: 'fxbed_plan',
  type: KIND,
  parentId: level.id,
  visible: true,
  metadata: {},
} as unknown as AnyNode
// Lives on the upper level but draws on this one through `floorplanLinkedLevelIds`.
const upper = LevelNode.parse({ id: 'level_plugin_upper', level: 1, children: ['fxshaft_plan'] })
const shaft = {
  object: 'node',
  id: 'fxshaft_plan',
  type: LINKED_KIND,
  parentId: upper.id,
  visible: true,
  metadata: {},
} as unknown as AnyNode
const nodes = { [level.id]: level, [bed.id]: bed, [upper.id]: upper, [shaft.id]: shaft } as Record<
  string,
  AnyNode
>

let restoreRegistry: () => void

beforeEach(async () => {
  restoreRegistry = nodeRegistry._snapshot()
  await loadPlugin({
    id: PLUGIN_ID,
    apiVersion: 1,
    nodes: [
      {
        kind: KIND,
        schemaVersion: 1,
        schema: z.looseObject({ id: z.string(), type: z.literal(KIND) }),
        category: 'structure',
        defaults: () => ({}),
        capabilities: {},
        floorplan: () => ({ kind: 'rect', x: 0, y: 0, width: 2, height: 1, fill: MARKER_FILL }),
      } as unknown as AnyNodeDefinition,
      {
        kind: LINKED_KIND,
        schemaVersion: 1,
        schema: z.looseObject({ id: z.string(), type: z.literal(LINKED_KIND) }),
        category: 'structure',
        defaults: () => ({}),
        capabilities: {},
        floorplanLinkedLevelIds: () => [level.id],
        floorplan: () => ({ kind: 'rect', x: 3, y: 0, width: 1, height: 1 }),
      } as unknown as AnyNodeDefinition,
    ],
  })
})

afterEach(() => {
  restoreRegistry()
})

function previewMarkup(installedPlugins: readonly string[]) {
  return renderToStaticMarkup(
    <FloorplanPreview
      levelId={level.id}
      scene={{ nodes, installedPlugins }}
      showCompass={false}
      showLevelSelector={false}
    />,
  )
}

describe('floor-plan output of a plugin kind', () => {
  test('the read-only preview draws it only while the plugin is installed', () => {
    expect(previewMarkup([PLUGIN_ID])).toContain(MARKER_FILL)
    expect(previewMarkup([])).not.toContain(MARKER_FILL)
  })
})
