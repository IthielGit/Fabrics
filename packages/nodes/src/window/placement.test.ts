import { afterEach, expect, test } from 'vitest'
import { WindowNode } from '@fabrics/core'
import { windowTakesStyle } from '@fabrics/core/building'
import { placedWindowFields, useWindowPlacement, WINDOW_PLACEMENT_HINTS } from './placement'

const initial = useWindowPlacement.getState()
afterEach(() => useWindowPlacement.setState(initial))

// The window tool updates its draft by merging the chips' fields, so a type that writes no sill
// keeps whatever the previous type left: cycled past Bay or Bow, a Fixed window placed without one.
test("the window tool's type chip gives every type its own sill, cycled past Bay and Bow", () => {
  let draft = WindowNode.parse({ ...placedWindowFields() })
  expect(draft.frameThickness).toBe(0.02)
  expect(draft.casingFaceA).toBe(true)
  expect(draft.casingFaceB).toBe(true)
  const seen: Record<string, boolean> = {}
  for (let step = 0; step < 18; step++) {
    useWindowPlacement.getState().cycleType()
    draft = { ...draft, ...placedWindowFields() }
    seen[draft.windowType] = draft.sill
  }
  expect(seen).toEqual({
    fixed: true,
    sliding: true,
    casement: true,
    awning: true,
    'tilt-turn': true,
    'single-hung': true,
    'double-hung': true,
    bay: false,
    bow: false,
    louvered: true,
  })
})

// A style shapes a Fixed window's panes; every other type draws its own sashes and ignores them.
test('a style is offered only on a Fixed window: the panel row, the L chip and what is placed', () => {
  expect(windowTakesStyle('fixed')).toBe(true)
  for (const type of [
    'sliding',
    'casement',
    'awning',
    'single-hung',
    'double-hung',
    'bay',
    'bow',
    'louvered',
  ] as const)
    expect([type, windowTakesStyle(type)]).toEqual([type, false])

  const styleChip = WINDOW_PLACEMENT_HINTS.find((hint) => hint.key === 'L')!
  useWindowPlacement.setState({ type: 'fixed', style: 'grid' })
  expect(styleChip.visible?.value()).toBe(true)
  expect(placedWindowFields().columnRatios).toHaveLength(2)

  useWindowPlacement.getState().cycleType()
  expect(useWindowPlacement.getState().type).not.toBe('fixed')
  expect(styleChip.visible?.value()).toBe(false)
  expect(placedWindowFields()).not.toHaveProperty('columnRatios')
})

test('new casement and awning placement writes outward; tilt-turn has no direction field', () => {
  for (const type of ['casement', 'awning'] as const) {
    useWindowPlacement.setState({ type })
    expect(placedWindowFields().openingDirection).toBe('outward')
  }
  useWindowPlacement.setState({ type: 'tilt-turn' })
  expect(placedWindowFields()).not.toHaveProperty('openingDirection')
  expect(placedWindowFields().openingShape).toBe('rectangle')
  expect(windowTakesStyle('tilt-turn')).toBe(false)
})

// M24 quater B3 (UX-08) : une fenêtre neuve est battante ; une fenêtre déjà enregistrée sans type
// reste fixe, pour ne changer ni la 3D, ni l'IFC, ni les métrés des projets existants.
test('a newly placed window is casement, a saved window without a type stays fixed', () => {
  expect(useWindowPlacement.getState().type).toBe('casement')
  const placed = WindowNode.parse({ ...placedWindowFields() })
  expect(placed.windowType).toBe('casement')
  expect(placed.openingDirection).toBe('outward')
  expect(placed.sill).toBe(true)

  const saved = WindowNode.parse({ id: 'window_saved', type: 'window' })
  expect(saved.windowType).toBe('fixed')
})
