import { afterEach, describe, expect, test } from 'vitest'
import {
  availableViews,
  editorHostViewRegistry,
  registerEditorHostView,
  unregisterEditorHostView,
} from '../lib/editor-views'
import useEditor, { normalizePersistedEditorUiState } from './use-editor'
import {
  activeViewLayout,
  activeViewModeCommand,
  DEFAULT_VIEW_LAYOUT,
  isViewVisible,
  sceneLayout,
  VIEW_2D,
  VIEW_3D,
  type ViewLayout,
  type ViewModeCommand,
  visibleScene,
  withViewModeCommand,
} from './view-layout'

function layout() {
  return activeViewLayout(useEditor.getState())
}

afterEach(() => {
  useEditor.getState().setCaptureMode(false)
  useEditor.getState().setFirstPersonMode(false)
  useEditor.getState().setWorkspaceMode('edit')
  useEditor.setState({ viewLayouts: {} })
  editorHostViewRegistry.reset()
})

describe('the stage layout', () => {
  // Fabrics (M24 quater B2, UX-06) : chaque panneau ne pilote que lui-même, jamais d'échange.
  test('a view sits in one pane: picking the other pane’s view changes nothing (no swap)', () => {
    useEditor.getState().setViewLayout(sceneLayout('split'))
    useEditor.getState().setPaneView(0, VIEW_3D)
    expect(layout().panes).toEqual([VIEW_2D, VIEW_3D])
    expect(layout().split).toBe(true)
  })

  test('in split, a pane’s own pick changes that pane only', () => {
    useEditor.getState().setViewLayout(sceneLayout('split'))
    useEditor.getState().setPaneView(1, 'gallery')
    expect(layout()).toMatchObject({ split: true, panes: [VIEW_2D, 'gallery'], focus: 1 })
  })

  test('a view opened beside the scene splits next to the focused pane', () => {
    useEditor.getState().showView('gallery', { beside: true })
    expect(layout()).toMatchObject({ split: true, panes: [VIEW_3D, 'gallery'], focus: 1 })
    expect(visibleScene(useEditor.getState())).toBe('3d')
  })

  test('opening a view already on screen only focuses it', () => {
    useEditor.getState().setViewLayout(sceneLayout('split'))
    useEditor.getState().showView(VIEW_3D)
    expect(layout()).toMatchObject({ panes: [VIEW_2D, VIEW_3D], focus: 1, split: true })
  })

  test('splitting from 3D brings the plan in on the left, as the split always did', () => {
    useEditor.getState().toggleSplit()
    expect(layout()).toMatchObject({ split: true, panes: [VIEW_2D, VIEW_3D], focus: 1 })
  })

  test('closing the split keeps the focused pane', () => {
    useEditor.getState().setViewLayout(sceneLayout('split'))
    useEditor.getState().focusViewPane(1)
    useEditor.getState().toggleSplit()
    expect(layout()).toMatchObject({ split: false, panes: [VIEW_3D, VIEW_2D] })
  })

  test('closing a view collapses its split, or brings a lone pane back to 3D', () => {
    useEditor.getState().showView('gallery', { beside: true })
    useEditor.getState().closeView('gallery')
    expect(layout()).toMatchObject({ split: false, panes: [VIEW_3D, VIEW_2D] })
    useEditor.getState().setViewLayout(sceneLayout('2d'))
    useEditor.getState().showView('gallery')
    useEditor.getState().closeView('gallery')
    expect(visibleScene(useEditor.getState())).toBe('3d')
  })

  test('a plan beside another view owns the scene like a plan alone', () => {
    useEditor.getState().setViewLayout(sceneLayout('2d'))
    useEditor.getState().showView('gallery', { beside: true })
    expect(visibleScene(useEditor.getState())).toBe('2d')
  })

  test('each workspace keeps its own layout', () => {
    useEditor.getState().setViewLayout(sceneLayout('split'))
    useEditor.getState().setWorkspaceMode('studio')
    expect(layout()).toEqual(DEFAULT_VIEW_LAYOUT)
    useEditor.getState().showView('gallery')
    useEditor.getState().setWorkspaceMode('edit')
    expect(visibleScene(useEditor.getState())).toBe('split')
  })

  test('capture frames in 3D alone and gives the layout back untouched', () => {
    useEditor.getState().setViewLayout(sceneLayout('2d'))
    useEditor.getState().setCaptureMode(true)
    expect(visibleScene(useEditor.getState())).toBe('3d')
    useEditor.getState().setCaptureMode(false)
    expect(visibleScene(useEditor.getState())).toBe('2d')
  })
})

// Fabrics (M24 quater B2, UX-06) : 2D · 3D · Côte à côte, trois commandes explicites.
describe('les commandes 2D · 3D · Côte à côte', () => {
  const single3d = sceneLayout('3d')
  const single2d = sceneLayout('2d')
  const split = { ...sceneLayout('split'), ratio: 0.4 }
  const gallery: ViewLayout = { split: false, panes: ['gallery', VIEW_3D], ratio: 0.5, focus: 0 }

  test.each<[string, ViewLayout, ViewModeCommand, Partial<ViewLayout>]>([
    ['3D seule → 2D : la 2D seule, sans partage', single3d, '2d', { split: false, panes: [VIEW_2D, VIEW_3D] }],
    ['2D seule → 3D : la 3D seule', single2d, '3d', { split: false, panes: [VIEW_3D, VIEW_2D] }],
    ['3D seule → Côte à côte : plan à gauche, la 3D garde la main', single3d, 'split', { split: true, panes: [VIEW_2D, VIEW_3D], focus: 1 }],
    ['2D seule → Côte à côte : le plan garde la main', single2d, 'split', { split: true, panes: [VIEW_2D, VIEW_3D], focus: 0 }],
    ['Côte à côte → 2D : retour à une seule vue', split, '2d', { split: false, panes: [VIEW_2D, VIEW_3D], focus: 0 }],
    ['Côte à côte → 3D : retour à une seule vue', split, '3d', { split: false, panes: [VIEW_3D, VIEW_2D], focus: 0 }],
    ['Côte à côte → Côte à côte : rien ne bouge', split, 'split', split],
    ['2D seule → 2D : rien ne bouge', single2d, '2d', { split: false, panes: [VIEW_2D, VIEW_3D] }],
    ['une autre vue seule → Côte à côte : elle reste, à gauche', gallery, 'split', { split: true, panes: ['gallery', VIEW_3D] }],
    ['une autre vue seule → 2D : le plan seul', gallery, '2d', { split: false, panes: [VIEW_2D, VIEW_3D] }],
  ])('%s', (_name, from, command, expected) => {
    const next = withViewModeCommand(from, command)
    expect(next).toMatchObject(expected)
    expect(next.ratio).toBe(from.ratio)
    expect(activeViewModeCommand(next)).toBe(command)
  })

  test('la commande allumée suit la disposition', () => {
    expect(activeViewModeCommand(single3d)).toBe('3d')
    expect(activeViewModeCommand(single2d)).toBe('2d')
    expect(activeViewModeCommand(split)).toBe('split')
    expect(activeViewModeCommand(gallery)).toBeNull()
  })

  test('par le magasin : la commande est gardée pour l’espace de travail', () => {
    useEditor.getState().runViewModeCommand('split')
    expect(visibleScene(useEditor.getState())).toBe('split')
    useEditor.getState().runViewModeCommand('2d')
    expect(visibleScene(useEditor.getState())).toBe('2d')
    expect(useEditor.getState().viewLayouts.edit).toMatchObject({ split: false, panes: [VIEW_2D, VIEW_3D] })
  })
})

describe('the deprecated viewMode for plugins written before views', () => {
  test('mirrors the scene on screen and sets it', () => {
    useEditor.getState().setViewMode('split')
    expect(visibleScene(useEditor.getState())).toBe('split')
    expect(useEditor.getState().viewMode).toBe('split')
    useEditor.getState().showView('gallery')
    expect(useEditor.getState().viewMode).toBe('3d')
    useEditor.getState().setCaptureMode(true)
    expect(useEditor.getState().viewMode).toBe('3d')
  })
})

describe('layouts saved before views', () => {
  test.each([
    ['3d', '3d'],
    ['2d', '2d'],
    ['split', 'split'],
  ] as const)('a stored %s view opens as %s, the plan on the left', (viewMode, scene) => {
    const state = normalizePersistedEditorUiState({ viewMode, floorplanPaneRatio: 0.4 } as never)
    const restored = state.viewLayouts.edit
    expect(restored).toBeDefined()
    if (!restored) return
    expect(
      visibleScene({
        viewLayouts: state.viewLayouts,
        workspaceMode: 'edit',
        isCaptureMode: false,
        isFirstPersonMode: false,
      }),
    ).toBe(scene)
    if (scene !== '3d') expect(restored).toMatchObject({ panes: [VIEW_2D, VIEW_3D], ratio: 0.4 })
  })

  test('an open floorplan from before view modes opens split', () => {
    const state = normalizePersistedEditorUiState({ isFloorplanOpen: true } as never)
    expect(state.viewLayouts.edit).toMatchObject({ split: true })
  })
})

describe('registered views', () => {
  test('dismissing a document removes it from both workspace layouts, including a hidden split pane', () => {
    registerEditorHostView({
      id: 'document:test',
      label: 'Plan.pdf',
      icon: { kind: 'iconify', name: 'lucide:file' },
      component: async () => ({ default: () => null }),
    })
    useEditor.getState().showView('document:test', { beside: true })
    useEditor.getState().setWorkspaceMode('studio')
    useEditor
      .getState()
      .setViewLayout({ ...DEFAULT_VIEW_LAYOUT, panes: [VIEW_3D, 'document:test'] })
    useEditor.getState().setViewPinned('document:test', true)
    unregisterEditorHostView('document:test')
    expect(editorHostViewRegistry.getSnapshot()).toEqual([])
    expect(useEditor.getState().pinnedViews['document:test']).toBeUndefined()
    expect(layout().panes).toEqual([VIEW_3D, VIEW_2D])
    useEditor.getState().setWorkspaceMode('edit')
    expect(layout()).toMatchObject({ split: false, panes: [VIEW_3D, VIEW_2D] })
  })

  test('a plugin view is offered only where its plugin is installed and its workspace matches', () => {
    registerEditorHostView({
      id: 'acme:pets',
      label: 'Pets',
      icon: { kind: 'iconify', name: 'lucide:cat' },
      component: async () => ({ default: () => null }),
      pluginId: 'acme',
    })
    registerEditorHostView({
      id: 'acme:habitat',
      label: 'Habitat',
      icon: { kind: 'iconify', name: 'lucide:house' },
      component: async () => ({ default: () => null }),
      pluginId: 'acme',
      workspaces: ['studio'],
    })
    const ids = (workspaceMode: string, installedPlugins: string[]) =>
      availableViews({
        registered: editorHostViewRegistry.getSnapshot(),
        workspaceMode,
        installedPlugins,
      }).map((view) => view.id)
    expect(ids('edit', [])).toEqual([VIEW_3D, VIEW_2D])
    expect(ids('edit', ['acme'])).toEqual([VIEW_3D, VIEW_2D, 'acme:pets'])
    expect(ids('studio', ['acme'])).toEqual([VIEW_3D, VIEW_2D, 'acme:habitat'])
  })

  test('the scene views cannot be replaced', () => {
    expect(() =>
      registerEditorHostView({
        id: VIEW_3D,
        label: '3D',
        icon: { kind: 'iconify', name: 'lucide:box' },
        component: async () => ({ default: () => null }),
      }),
    ).toThrow()
  })

  test('a layout naming a view that is gone keeps it, so the choice returns with the view', () => {
    useEditor.getState().showView('acme:pets')
    expect(isViewVisible(useEditor.getState(), 'acme:pets')).toBe(true)
    expect(isViewVisible(useEditor.getState(), VIEW_3D)).toBe(false)
  })
})
