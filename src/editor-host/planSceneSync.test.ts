/**
 * M24 bis U7 (C3, C10) : un seul historique et un seul enregistrement pour l'éditeur du plan. L'éditeur est
 * simulé : sa scène (`nodes`), ses gestes validés (`subscribeSceneCommits`) et son historique délégué.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlanScene } from '../features/scene/sceneTypes'

type Graph = { nodes: Record<string, unknown>; rootNodeIds: string[] }

type Delegate = {
  getState: () => { canUndo: boolean; canRedo: boolean }
  undo: () => { kind: string }
  redo: () => { kind: string }
}

const editor = vi.hoisted(() => ({
  commitListeners: new Set<(commit: { origin: string }) => void>(),
  delegate: null as Delegate | null,
  applied: [] as unknown[],
}))

vi.mock('@fabrics/editor', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getSavedSceneDocument: () => ({ nodes: editorNodes(), rootNodeIds: [] }),
  subscribeSceneCommits: (listener: (commit: { origin: string }) => void) => {
    editor.commitListeners.add(listener)
    return () => editor.commitListeners.delete(listener)
  },
  installHistoryCommandDelegate: (delegate: Delegate) => {
    editor.delegate = delegate
    return () => {
      editor.delegate = null
    }
  },
  applySceneGraphToEditor: (graph: Graph) => {
    editor.applied.push(graph)
    // L'éditeur complète la scène reçue (nouvel objet) et l'enregistre dans son historique : un geste « local ».
    setEditorNodes({ ...graph.nodes })
    for (const listener of editor.commitListeners) listener({ origin: 'local' })
  },
}))

const { useScene } = await import('@fabrics/core')
function editorNodes(): Record<string, unknown> {
  return useScene.getState().nodes as unknown as Record<string, unknown>
}
function setEditorNodes(nodes: Record<string, unknown>) {
  useScene.setState({ nodes } as never)
}
function setTracking(on: boolean) {
  const temporal = useScene.temporal.getState()
  if (on) temporal.resume()
  else temporal.pause()
}

const { createExamplePlanProject } = await import('../features/documents/createProject')
const { setCollabHistory, undoDepth, useEditorStore } = await import('../stores/editorStore')
const { useCollabStore } = await import('../stores/collabStore')
const { startPlanSceneSync } = await import('./planSceneSync')

const store = () => useEditorStore.getState()
const scene = () => store().project!.scene as PlanScene

/** Geste validé dans l'éditeur : un nœud renommé. */
function editorGesture(id: string, name: string) {
  const node = editorNodes()[id] as Record<string, unknown>
  setEditorNodes({ ...editorNodes(), [id]: { ...node, name } })
  for (const listener of editor.commitListeners) listener({ origin: 'local' })
}

let stop: () => void
let wallId: string

beforeEach(() => {
  vi.useFakeTimers()
  store().loadProject(createExamplePlanProject(new Date('2026-12-09T00:00:00Z')))
  const opened = scene()
  setTracking(true)
  setEditorNodes({ ...opened.nodes })
  editor.applied = []
  wallId = Object.keys(opened.nodes).find((id) => (opened.nodes[id] as { type?: string }).type === 'wall')!
  stop = startPlanSceneSync()
})

afterEach(() => {
  stop()
  setTracking(true)
  vi.useRealTimers()
})

describe('éditeur du plan ↔ scène du projet (M24 bis U7)', () => {
  it('chaque geste validé est écrit tout de suite dans la scène : une étape d’annulation par geste', () => {
    editorGesture(wallId, 'Mur A')
    vi.runAllTimers()
    editorGesture(wallId, 'Mur B')
    vi.runAllTimers()
    expect((scene().nodes[wallId] as { name?: string }).name).toBe('Mur B')
    expect(undoDepth()).toBe(2)
  })

  it('pendant un geste (historique de l’éditeur suspendu), rien n’est écrit', () => {
    setTracking(false)
    editorGesture(wallId, 'En cours')
    vi.runAllTimers()
    expect(undoDepth()).toBe(0)
  })

  it('Ctrl+Z de l’éditeur passe par l’historique unique, et « rétablir » reste possible', () => {
    editorGesture(wallId, 'Mur A')
    vi.runAllTimers()
    expect(editor.delegate!.getState().canUndo).toBe(true)
    expect(editor.delegate!.undo().kind).toBe('applied')
    vi.runAllTimers()
    // La scène annulée est appliquée à l'éditeur, sans être réécrite comme un nouveau geste.
    expect(editor.applied).toHaveLength(1)
    expect((editorNodes()[wallId] as { name?: string }).name).not.toBe('Mur A')
    expect(editor.delegate!.getState().canRedo).toBe(true)
    expect(editor.delegate!.redo().kind).toBe('applied')
    expect((scene().nodes[wallId] as { name?: string }).name).toBe('Mur A')
  })

  it('rien à annuler : l’éditeur en est informé', () => {
    expect(editor.delegate!.undo().kind).toBe('empty')
  })

  it('en collaboration (compte connecté), Ctrl+Z et Ctrl+Y suivent l’historique partagé, comme les boutons', () => {
    const calls: string[] = []
    setCollabHistory({ undo: () => calls.push('undo'), redo: () => calls.push('redo') })
    useCollabStore.getState().setActive(true)
    useCollabStore.getState().setHistory(true, true)
    try {
      // L'historique local de la scène est vide : seul celui de la session partagée compte.
      expect(store().sceneHistory.canUndo).toBe(false)
      expect(editor.delegate!.getState()).toMatchObject({ canUndo: true, canRedo: true })
      expect(editor.delegate!.undo().kind).toBe('applied')
      expect(editor.delegate!.redo().kind).toBe('applied')
      expect(calls).toEqual(['undo', 'redo'])
    } finally {
      setCollabHistory(null)
      useCollabStore.getState().reset()
    }
  })
})
