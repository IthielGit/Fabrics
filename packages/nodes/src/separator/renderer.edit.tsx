'use client'
import type { SeparatorNode } from '@fabrics/core'
import { useEditor } from '@fabrics/editor'
import SeparatorRenderer from './renderer'

export default function EditorSeparatorRenderer({ node }: { node: SeparatorNode }) {
  const focusedZoneId = useEditor((s) => s.room?.zoneId)
  return <SeparatorRenderer node={node} focusedZoneId={focusedZoneId} />
}
