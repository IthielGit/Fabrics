import { emitter } from '@fabrics/core'
import { useEditor } from '@fabrics/editor'
import { useViewer } from '@fabrics/viewer'

export function beginFenceFeaturePlacement(kind: 'gate' | 'opening') {
  emitter.emit('tool:cancel')
  const editor = useEditor.getState()
  editor.setPhase('building')
  editor.setMode('build')
  editor.setTool('fence')
  editor.setToolDefaults('fence', { featurePlacement: kind })
  useViewer.getState().setSelection({ selectedIds: [] })
}
