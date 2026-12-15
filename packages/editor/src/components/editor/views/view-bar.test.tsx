import { afterEach, describe, expect, test } from 'vitest'
import { useViewer } from '@fabrics/viewer'
import { renderCurrentMarkup } from '../../../test-utils/render-current-markup'
import { SCENE_VIEWS, type EditorViewDescriptor } from '../../../lib/editor-views'
import { sceneLayout, type ViewLayout } from '../../../store/view-layout'
import { GroundModeToggle, paneTabs } from './view-bar'

const saved = useViewer.getState()

afterEach(() => {
  useViewer.setState(saved, true)
})

test('over a level at grade the bar says nothing about the ground', () => {
  useViewer.setState({ belowGrade: false })
  expect(renderCurrentMarkup(<GroundModeToggle />)).toBe('')
})

test('over a level below grade the bar says the ground is veiled, the ground on Auto', () => {
  useViewer.setState({ belowGrade: true, gradeStanding: 'below-grade', groundMode: 'auto' })
  const bar = renderCurrentMarkup(<GroundModeToggle />)
  expect(bar).toContain('Below grade · ground veiled')
  expect(bar).toMatch(/aria-pressed="true"[^>]*>Auto</)
})

test('the person who keeps the ground solid is told so', () => {
  useViewer.setState({ belowGrade: true, gradeStanding: 'below-grade', groundMode: 'solid' })
  const bar = renderCurrentMarkup(<GroundModeToggle />)
  expect(bar).toContain('Below grade · ground solid')
  expect(bar).toMatch(/aria-pressed="true"[^>]*>Solid</)
})

test('a level only partly below grade is named as such, its ground veiled where the hill stands', () => {
  useViewer.setState({
    belowGrade: true,
    gradeStanding: 'partly-below-grade',
    groundWindowVeiled: true,
    groundMode: 'auto',
  })
  expect(renderCurrentMarkup(<GroundModeToggle />)).toContain('Partly below grade · ground veiled')
  // From the walk-out side nothing is in the way: the ground reads solid, the toggle stays.
  useViewer.setState({ groundWindowVeiled: false })
  expect(renderCurrentMarkup(<GroundModeToggle />)).toContain('Partly below grade · ground solid')
})

test("a hillside in the eye's way over a level at grade says only that the ground is veiled", () => {
  useViewer.setState({
    belowGrade: false,
    gradeStanding: 'at-grade',
    groundWindowVeiled: true,
    groundMode: 'auto',
  })
  expect(renderCurrentMarkup(<GroundModeToggle />)).toContain('Ground veiled')
  useViewer.setState({ groundMode: 'solid' })
  expect(renderCurrentMarkup(<GroundModeToggle />)).toContain('Ground solid')
})

// Fabrics (M24 quater B2, UX-06) : chaque panneau ne propose que ce qui change ce panneau.
describe('les onglets d’un panneau', () => {
  const gallery: EditorViewDescriptor = {
    id: 'gallery',
    label: 'Galerie',
    icon: { kind: 'iconify', name: 'lucide:image' },
    defaultPinned: true,
  }
  const views = [...SCENE_VIEWS, gallery]
  const ids = (layout: ViewLayout, pane: 0 | 1, sceneSwitch: boolean) =>
    paneTabs(views, layout, pane, {}, sceneSwitch).map((view) => view.id)

  test('côte à côte, la vue de l’autre panneau n’est jamais proposée (plus d’échange)', () => {
    const split = sceneLayout('split')
    expect(ids(split, 0, false)).toEqual(['2d', 'gallery'])
    expect(ids(split, 1, false)).toEqual(['3d', 'gallery'])
    expect(ids(split, 1, true)).toEqual(['3d', 'gallery'])
  })

  test('une seule vue au bureau : 2D et 3D sont laissées aux commandes de la barre', () => {
    // La vue affichée n'est pas répétée : elle est déjà active dans les commandes de droite.
    expect(ids(sceneLayout('3d'), 0, false)).toEqual(['gallery'])
  })

  test('sur mobile (pas de commandes), les onglets 2D et 3D restent', () => {
    expect(ids(sceneLayout('3d'), 0, true)).toEqual(['3d', '2d', 'gallery'])
  })
})
