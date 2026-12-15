import { afterEach, expect, test } from 'vitest'
import { GROUP_ROTATE_DRAG_LABEL, ROTATE_HANDLE_DRAG_LABEL } from '../lib/contextual-help'
import useEditor, {
  getActiveSnapContext,
  isAngleSnapActive,
  migratePersistedSnapDefaults,
  normalizePersistedEditorLayoutState,
} from './use-editor'
import useInteractionScope from './use-interaction-scope'

const initialEditor = useEditor.getState()
const initialScope = useInteractionScope.getState()
afterEach(() => {
  useEditor.setState(initialEditor)
  useInteractionScope.setState(initialScope)
})

for (const handle of [ROTATE_HANDLE_DRAG_LABEL, GROUP_ROTATE_DRAG_LABEL]) {
  test(`${handle} reads and cycles the shared mode without changing placement modes`, () => {
    useInteractionScope.getState().begin({ kind: 'handle-drag', nodeId: 'item_test', handle })
    const placementModes = useEditor.getState().snappingModeByContext
    expect(getActiveSnapContext()).toBe('rotation')
    expect(isAngleSnapActive()).toBe(true)
    expect(useEditor.getState().cycleSnappingMode()).toBe('off')
    expect(isAngleSnapActive()).toBe(false)
    expect(useEditor.getState().snappingModeByContext.wall).toBe(placementModes.wall)
    expect(useEditor.getState().snappingModeByContext.item).toBe(placementModes.item)
    expect(useEditor.getState().cycleSnappingMode()).toBe('angles')
    expect(isAngleSnapActive()).toBe(true)
  })
}

test('older persisted preferences receive the rotation default and retain other modes', () => {
  const merged = normalizePersistedEditorLayoutState({
    snappingModeByContext: { wall: 'off', item: 'lines', polygon: 'grid' },
  })
  expect(merged?.snappingModeByContext).toEqual({
    wall: 'off',
    item: 'lines',
    polygon: 'grid',
    rotation: 'angles',
  })
})

test('persisted rotation mode is retained when valid and reset when invalid', () => {
  expect(
    normalizePersistedEditorLayoutState({ snappingModeByContext: { rotation: 'off' } })
      .snappingModeByContext.rotation,
  ).toBe('off')
  expect(
    normalizePersistedEditorLayoutState({ snappingModeByContext: { rotation: 'grid' } })
      .snappingModeByContext.rotation,
  ).toBe('angles')
})

// M24 quinquies D1: preferences stored before version 1 lose their item mode
// once (the old `lines` default), so items, doors and windows open on the grid.
test('version 0 preferences reset the item mode to the new grid default', () => {
  const migrated = migratePersistedSnapDefaults(
    { gridSnapStep: 0.25, snappingModeByContext: { wall: 'off', item: 'lines', polygon: 'grid' } },
    0,
  ) as Parameters<typeof normalizePersistedEditorLayoutState>[0]
  const merged = normalizePersistedEditorLayoutState(migrated)
  expect(merged.snappingModeByContext).toEqual({
    wall: 'off',
    item: 'grid',
    polygon: 'grid',
    rotation: 'angles',
  })
  expect(merged.gridSnapStep).toBe(0.25)
})

test('version 1 preferences keep an item mode chosen by the user', () => {
  const stored = { snappingModeByContext: { item: 'lines' } }
  expect(migratePersistedSnapDefaults(stored, 1)).toBe(stored)
  expect(migratePersistedSnapDefaults(null, 0)).toBeNull()
})
