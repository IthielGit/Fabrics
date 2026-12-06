'use client'

import { type AnyNode, type AnyNodeId, useScene } from '@fabrics/core'
import { EDITOR_LAYER, triggerSFX } from '@fabrics/editor'
import { useViewer } from '@fabrics/viewer'
import { useMemo } from 'react'
import HeritageCrookLightPreview from './heritage-crook-light-preview'
import { usePlacement } from './placement'
import { HeritageCrookLightNode } from './schema'
import { useStreetscapeStore } from './store'

export default function HeritageCrookLightTool() {
  const activeLevelId = useViewer((s) => s.selection.levelId)
  const height = useStreetscapeStore((s) => s.heritageCrookHeight)
  const armReach = useStreetscapeStore((s) => s.heritageCrookArmReach)
  const lightOn = useStreetscapeStore((s) => s.heritageCrookLightOn)

  const previewNode = useMemo(
    () =>
      HeritageCrookLightNode.parse({
        height,
        armReach,
        lightOn,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
      }),
    [armReach, height, lightOn],
  )

  const { cursorRef, cursorVisible } = usePlacement(activeLevelId, (position, rotationY) => {
    if (!activeLevelId) return
    const brush = useStreetscapeStore.getState()
    const crookLight = HeritageCrookLightNode.parse({
      height: brush.heritageCrookHeight,
      armReach: brush.heritageCrookArmReach,
      lightOn: brush.heritageCrookLightOn,
      position,
      rotation: [0, rotationY, 0],
    })
    useScene
      .getState()
      .createNode(crookLight as unknown as AnyNode, activeLevelId as AnyNodeId)
    useViewer.getState().setSelection({ selectedIds: [crookLight.id as AnyNodeId] })
    triggerSFX('sfx:item-place')
  })

  if (!activeLevelId) return null

  return (
    <group layers={EDITOR_LAYER} ref={cursorRef} visible={cursorVisible}>
      <HeritageCrookLightPreview node={previewNode} />
    </group>
  )
}
