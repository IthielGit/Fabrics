import type { BlockNode as BlockNodeType } from '@fabrics/core'

import type { FloorplanNodeExtension } from '@fabrics/editor'
import type { NodeEditContribution } from '../definition-contributions'
import { blockContextualHelp } from './contextual-help'
import { blockPaint } from './paint'
import { blockParametrics } from './parametrics'
import type { BlockNode } from './schema'

export const blockEditContribution: NodeEditContribution<typeof BlockNode> = {
  snapProfile: 'structural',
  extensions: {
    'fabrics:editor/floorplan': {
      tool: () => import('./tool'),
      preferredView: '3d',
    } satisfies FloorplanNodeExtension<BlockNodeType>,
    'fabrics:editor/contextual-help': blockContextualHelp,
  },
  capabilities: {
    paint: blockPaint,
  },
  parametrics: blockParametrics,
  affordanceTools: {
    selection: () => import('./selection'),
  },
  preview: () => import('./preview'),
  tool: () => import('./tool'),
  toolHints: [
    { key: 'Left click', label: 'Place block' },
    { key: 'Esc', label: 'Cancel' },
  ],
}
