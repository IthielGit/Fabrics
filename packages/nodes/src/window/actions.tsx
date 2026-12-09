'use client'
import { type AnyNodeId, useEditorI18n, useScene } from '@fabrics/core'
import { ActionMenuButton } from '@fabrics/editor'
import { useViewer } from '@fabrics/viewer'
import { ArrowLeftRight } from 'lucide-react'
import { applyOpeningSwap } from '../shared/opening-swap'
import { windowMechanism } from './mechanism'
import { canSwapWindowHinge, swapWindowHingePatch } from './swing'

/**
 * The window's action-menu contribution, in 2D and 3D, mirroring the door's: swap a casement's
 * hinge side without opening the panel. One undo step; a closed window opens so the new side
 * shows.
 */
export default function WindowActions() {
  const i18n = useEditorI18n()
  const selected = useViewer((s) => s.selection.selectedIds)
  const windowNode = useScene((s) => {
    const node = selected.length === 1 ? s.nodes[selected[0] as AnyNodeId] : undefined
    return node?.type === 'window' ? node : undefined
  })
  const readOnly = useScene((s) => s.readOnly)
  if (!windowNode || readOnly || !canSwapWindowHinge(windowNode)) return null
  return (
    <ActionMenuButton
      label={i18n._({ id: 'node.window.actions.swapHingeSide', message: 'Swap hinge side' })}
      onClick={(event) => {
        event.stopPropagation()
        applyOpeningSwap(windowNode, swapWindowHingePatch(windowNode), windowMechanism)
      }}
    >
      <ArrowLeftRight className="h-4 w-4" />
    </ActionMenuButton>
  )
}
