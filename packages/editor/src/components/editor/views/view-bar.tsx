'use client'

import { type MessageDescriptor, type EditorI18n, useEditorI18n } from '@fabrics/core'
import { type GroundMode, useViewer } from '@fabrics/viewer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  useIsMobile,
} from '@fabrics/viewer/ui'
import {
  ArrowLeftRight,
  Box,
  Check,
  ChevronDown,
  Columns2,
  LayoutPanelTop,
  Pin,
  PinOff,
  Square,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { type EditorViewDescriptor, isSceneView, isViewPinned } from '../../../lib/editor-views'
import { cn } from '../../../lib/utils'
import useEditor from '../../../store/use-editor'
import {
  activeViewModeCommand,
  VIEW_2D,
  VIEW_3D,
  type ViewLayout,
  type ViewModeCommand,
  type ViewPaneIndex,
} from '../../../store/view-layout'
import { IconRefGlyph } from '../../ui/icon-ref'
import { PLUGINS_VIEW_ID, useActiveViewLayout, useEditorViews } from './use-editor-views'

/**
 * Fabrics : contrôle segmenté « encastré » — un fond discret, des segments arrondis à
 * l'intérieur, et le segment actif posé dessus comme une pastille. L'état actif se lit d'un
 * coup d'œil, ce que le simple voile de 6 % ne permettait pas.
 */
const GROUP = cn(
  'pointer-events-auto inline-flex h-8 shrink-0 items-stretch gap-0.5 rounded-[10px] p-0.5',
  'border border-border bg-background/90',
)
const SEGMENT = cn(
  'flex items-center justify-center gap-1.5 rounded-[7px] px-2.5 font-medium text-xs',
  'outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
)
const ACTIVE =
  'bg-black/8 text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.25)] dark:bg-white/14 dark:text-white'
const IDLE =
  'text-muted-foreground hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8'

/** The views of one pane: its pinned views, the one it shows, and a menu with the rest. */
/** Built-in views are named by the editor; host and plugin views bring their own label. */
function viewLabel(view: EditorViewDescriptor, i18n: EditorI18n): string {
  if (view.id === VIEW_3D) return i18n._({ id: 'editor.views.view3d', message: '3D' })
  if (view.id === VIEW_2D) return i18n._({ id: 'editor.views.view2d', message: '2D' })
  if (view.id === PLUGINS_VIEW_ID) return i18n._({ id: 'editor.views.plugins', message: 'Plugins' })
  return view.label
}

/**
 * Fabrics (M24 quater B2, UX-06) : les onglets d'un panneau. La vue de l'autre panneau n'y figure
 * pas (un clic n'échange plus les panneaux) ; avec `sceneSwitch` à faux, hors vue côte à côte, la
 * 2D et la 3D sont laissées aux commandes 2D · 3D · Côte à côte de la barre — y compris la vue
 * affichée, qui n'est plus répétée à gauche (elle l'est déjà, active, à droite).
 */
export function paneTabs(
  views: readonly EditorViewDescriptor[],
  layout: ViewLayout,
  pane: ViewPaneIndex,
  pinnedViews: Readonly<Record<string, boolean>>,
  sceneSwitch: boolean,
): EditorViewDescriptor[] {
  const current = layout.panes[pane]
  const other = layout.split ? layout.panes[pane === 0 ? 1 : 0] : null
  const sceneTabs = sceneSwitch || layout.split
  return views.filter(
    (view) =>
      (sceneTabs || !isSceneView(view.id)) &&
      (view.id === current || (isViewPinned(view, pinnedViews) && view.id !== other)),
  )
}

export function ViewTabs({
  pane,
  className,
  sceneSwitch = true,
}: {
  pane: ViewPaneIndex
  className?: string
  /** Faux quand la barre montre déjà les commandes 2D · 3D · Côte à côte (bureau). */
  sceneSwitch?: boolean
}) {
  const i18n = useEditorI18n()
  const layout = useActiveViewLayout()
  const views = useEditorViews()
  const pinnedViews = useEditor((s) => s.pinnedViews)
  const current = layout.panes[pane]
  const otherPaneView = layout.split ? layout.panes[pane === 0 ? 1 : 0] : null
  const tabs = paneTabs(views, layout, pane, pinnedViews, sceneSwitch)
  const activeIndex = tabs.findIndex((view) => view.id === current)
  const tabList = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = tabList.current
    const tab = list?.children.item(activeIndex)
    if (!list || !(tab instanceof HTMLElement)) return
    const reveal = () => {
      const bounds = list.getBoundingClientRect()
      const target = tab.getBoundingClientRect()
      if (target.right > bounds.right) list.scrollLeft += target.right - bounds.right
      else if (target.left < bounds.left) list.scrollLeft -= bounds.left - target.left
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    observer.observe(tab)
    return () => observer.disconnect()
  }, [activeIndex])

  return (
    <div className={cn(GROUP, 'min-w-0 shrink', className)}>
      <div
        aria-label={i18n._({
          id: 'editor.views.viewBar.paneViews',
          message: 'Pane {pane} views',
          values: { pane: pane + 1 },
        })}
        className={cn(
          'flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]',
          tabs.length === 0 && 'hidden',
        )}
        role="tablist"
        ref={tabList}
      >
        {tabs.map((view) => (
          <div
            className={cn(
              'group flex shrink-0 items-center rounded-[7px] transition-colors',
              view.id === current ? ACTIVE : IDLE,
            )}
            key={view.id}
          >
            <button
              aria-selected={view.id === current}
              className={cn(SEGMENT, 'h-full focus-visible:ring-inset', view.onClose && 'pr-1')}
              onClick={() => useEditor.getState().setPaneView(pane, view.id)}
              onKeyDown={(event) => {
                if (event.key === 'Delete' && view.onClose) {
                  event.preventDefault()
                  view.onClose()
                  return
                }
                const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
                if (!offset && event.key !== 'Home' && event.key !== 'End') return
                event.preventDefault()
                const index = tabs.indexOf(view)
                const target =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : (index + offset + tabs.length) % tabs.length
                const next = tabs[target]
                if (next) {
                  useEditor.getState().setPaneView(pane, next.id)
                  const buttons = event.currentTarget
                    .closest('[role="tablist"]')
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  buttons?.[target]?.focus()
                }
              }}
              tabIndex={view.id === current ? 0 : -1}
              title={viewLabel(view, i18n)}
              role="tab"
              type="button"
            >
              <IconRefGlyph icon={view.icon} size={14} />
              <span className="max-w-36 truncate">{viewLabel(view, i18n)}</span>
            </button>
            {view.onClose && (
              <button
                aria-label={i18n._({
                  id: 'editor.views.viewBar.closeLabel',
                  message: 'Close {label}',
                  values: { label: viewLabel(view, i18n) },
                })}
                className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                onClick={view.onClose}
                type="button"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        ))}
      </div>
      <MoreViewsMenu
        current={current}
        labelled={tabs.length === 0}
        pane={pane}
        taken={otherPaneView}
        views={views}
      />
    </div>
  )
}

const GROUND_MODES = [
  {
    mode: 'auto',
    label: /* i18n */ { id: 'editor.views.viewBar.auto', message: 'Auto' },
    title: /* i18n */ {
      id: 'editor.views.viewBar.veilTheGroundOverALevel',
      message: 'Veil the ground over a level below grade',
    },
  },
  {
    mode: 'solid',
    label: /* i18n */ { id: 'editor.views.viewBar.solid', message: 'Solid' },
    title: /* i18n */ {
      id: 'editor.views.viewBar.keepTheGroundSolid',
      message: 'Keep the ground solid',
    },
  },
] as const satisfies ReadonlyArray<{
  mode: GroundMode
  label: MessageDescriptor
  title: MessageDescriptor
}>

/**
 * Over a level below grade the ground is veiled so its rooms show, and the bar says so: the
 * person can keep the ground solid instead (Ground: Auto / Solid). The same word covers the
 * ground window — a hillside in the eye's way, veiled only where it hides the house — over
 * a level at grade or only partly below it.
 */
export function GroundModeToggle() {
  const i18n = useEditorI18n()
  const belowGrade = useViewer((s) => s.belowGrade)
  const gradeStanding = useViewer((s) => s.gradeStanding)
  const groundWindowVeiled = useViewer((s) => s.groundWindowVeiled)
  const groundMode = useViewer((s) => s.groundMode)
  if (!(belowGrade || groundWindowVeiled)) return null
  const veiled =
    groundMode === 'auto' &&
    ((belowGrade && gradeStanding !== 'partly-below-grade') || groundWindowVeiled)
  const standing =
    gradeStanding === 'partly-below-grade'
      ? 'partly'
      : gradeStanding === 'below-grade'
        ? 'below'
        : 'other'
  const label = veiled
    ? i18n._({
        id: 'editor.views.viewBar.groundVeiled',
        message:
          '{standing, select, partly {Partly below grade · ground veiled} below {Below grade · ground veiled} other {Ground veiled}}',
        values: { standing },
      })
    : i18n._({
        id: 'editor.views.viewBar.groundSolid',
        message:
          '{standing, select, partly {Partly below grade · ground solid} below {Below grade · ground solid} other {Ground solid}}',
        values: { standing },
      })
  return (
    <div
      aria-label={i18n._({ id: 'editor.views.viewBar.ground', message: 'Ground' })}
      className={GROUP}
      role="group"
    >
      <span className="flex items-center px-2.5 text-muted-foreground text-xs">{label}</span>
      {GROUND_MODES.map(({ mode, label, title }) => (
        <button
          aria-pressed={groundMode === mode}
          className={cn(SEGMENT, groundMode === mode ? ACTIVE : IDLE)}
          key={mode}
          onClick={() => useViewer.getState().setGroundMode(mode)}
          title={i18n._(title)}
          type="button"
        >
          {i18n._(label)}
        </button>
      ))}
    </div>
  )
}

const VIEW_MODE_COMMANDS = [
  {
    command: '2d',
    label: /* i18n */ { id: 'editor.views.view2d', message: '2D' },
    title: /* i18n */ { id: 'editor.views.viewBar.show2dOnly', message: '2D plan only' },
  },
  {
    command: '3d',
    label: /* i18n */ { id: 'editor.views.view3d', message: '3D' },
    title: /* i18n */ { id: 'editor.views.viewBar.show3dOnly', message: '3D view only' },
  },
  {
    command: 'split',
    label: /* i18n */ { id: 'editor.views.viewBar.sideBySide', message: 'Side by side' },
    title: /* i18n */ {
      id: 'editor.views.viewBar.sideBySideTitle',
      message: 'Plan and 3D side by side (\\)',
    },
  },
] as const satisfies ReadonlyArray<{
  command: ViewModeCommand
  label: MessageDescriptor
  title: MessageDescriptor
}>

/**
 * Fabrics (M24 quater B2, UX-06) : trois commandes nommées à la droite de la barre, 2D · 3D ·
 * Côte à côte, et en vue côte à côte l'échange des panneaux. 2D et 3D ramènent toujours à une
 * seule vue ; avant, un unique bouton « Partager » ouvrait et fermait la vue partagée.
 */
function ViewModeControls() {
  const i18n = useEditorI18n()
  const layout = useActiveViewLayout()
  const split = layout.split
  const active = activeViewModeCommand(layout)
  return (
    <div
      aria-label={i18n._({ id: 'editor.views.viewBar.viewMode', message: 'View' })}
      className={GROUP}
      role="group"
    >
      {VIEW_MODE_COMMANDS.map(({ command, label, title }) => (
        <button
          aria-pressed={active === command}
          className={cn(SEGMENT, active === command ? ACTIVE : IDLE)}
          data-view-mode={command}
          key={command}
          onClick={() => useEditor.getState().runViewModeCommand(command)}
          title={i18n._(title)}
          type="button"
        >
          {command === '2d' && <Square className="h-3.5 w-3.5" />}
          {command === '3d' && <Box className="h-3.5 w-3.5" />}
          {command === 'split' && <Columns2 className="h-3.5 w-3.5" />}
          <span>{i18n._(label)}</span>
        </button>
      ))}
      {split && <span aria-hidden className="mx-0.5 my-1.5 w-px bg-border" />}
      {split && (
        <button
          aria-label={i18n._({ id: 'editor.views.viewBar.swapPanes', message: 'Swap panes' })}
          className={cn(SEGMENT, IDLE, 'px-2')}
          onClick={() => useEditor.getState().swapPanes()}
          title={i18n._({ id: 'editor.views.viewBar.swapPanes', message: 'Swap panes' })}
          type="button"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

/**
 * The bar row above the stage: one bar per pane, aligned with it — the pane's
 * views on the left (the first pane followed by the host's `leading` content),
 * the view commands (2D · 3D · Côte à côte) at the right end of the last pane.
 */
export function ViewBarRow({ start, leading }: { start?: ReactNode; leading?: ReactNode }) {
  const layout = useActiveViewLayout()
  const isMobile = useIsMobile()
  useSplitShortcut(!isMobile)
  const panes = layout.split ? ([0, 1] as const) : ([0] as const)
  return (
    <div className="relative h-12 shrink-0">
      {panes.map((pane) => {
        const left = pane === 0 ? 0 : layout.ratio
        const right = pane === 0 && layout.split ? layout.ratio : 1
        const isLast = pane === panes.length - 1
        return (
          <div
            className="absolute inset-y-0 flex min-w-0 items-center gap-2 px-3"
            data-view-bar={pane}
            key={pane}
            style={{ left: `${left * 100}%`, width: `${(right - left) * 100}%` }}
          >
            {pane === 0 && start}
            <ViewTabs pane={pane} sceneSwitch={isMobile} />
            {isSceneView(layout.panes[pane]) && <GroundModeToggle />}
            {pane === 0 && leading}
            <span className="flex-1" />
            {isLast && !isMobile && <ViewModeControls />}
          </div>
        )
      })}
    </div>
  )
}

/**
 * `\` opens or closes the split. Bound here rather than in `useKeyboard`, which
 * stands down outside the edit workspace: the split works in every workspace.
 */
export function useSplitShortcut(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '\\' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      useEditor.getState().toggleSplit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}

function MoreViewsMenu({
  pane,
  current,
  labelled,
  taken,
  views,
}: {
  pane: ViewPaneIndex
  current: string
  /** Seul dans son groupe (aucun onglet) : le bouton dit « Vues » au lieu d'un simple chevron. */
  labelled: boolean
  /** La vue de l'autre panneau en vue côte à côte : grisée ici (Fabrics, M24 quater B2). */
  taken: string | null
  views: EditorViewDescriptor[]
}) {
  const i18n = useEditorI18n()
  const pinnedViews = useEditor((s) => s.pinnedViews)
  const setPaneView = useEditor((s) => s.setPaneView)
  const setViewPinned = useEditor((s) => s.setViewPinned)
  const listed = views.filter((view) => view.id !== PLUGINS_VIEW_ID)
  const canBrowse = views.some((view) => view.id === PLUGINS_VIEW_ID)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={i18n._({ id: 'editor.views.viewBar.moreViews', message: 'More views' })}
          className={cn(
            SEGMENT,
            IDLE,
            'shrink-0 data-[state=open]:bg-black/8 data-[state=open]:text-foreground dark:data-[state=open]:bg-white/10',
            labelled ? 'gap-1 pr-2' : 'px-1.5',
          )}
          title={i18n._({ id: 'editor.views.viewBar.moreViews', message: 'More views' })}
          type="button"
        >
          {labelled && (
            <>
              <LayoutPanelTop className="h-3.5 w-3.5" />
              <span>{i18n._({ id: 'editor.views.viewBar.views', message: 'Views' })}</span>
            </>
          )}
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-muted-foreground text-xs">
          {i18n._({ id: 'editor.views.viewBar.views', message: 'Views' })}
        </DropdownMenuLabel>
        {listed.map((view) => {
          const pinned = isViewPinned(view, pinnedViews)
          return (
            <DropdownMenuItem
              className="gap-2.5"
              disabled={view.id === taken}
              key={view.id}
              onSelect={() => setPaneView(pane, view.id)}
              title={
                view.id === taken
                  ? i18n._({
                      id: 'editor.views.viewBar.shownInOtherPane',
                      message: 'Already shown in the other pane',
                    })
                  : undefined
              }
            >
              <IconRefGlyph icon={view.icon} size={16} />
              <span className="min-w-0 flex-1 truncate">{viewLabel(view, i18n)}</span>
              {view.id === current && <Check className="h-3.5 w-3.5 text-muted-foreground" />}
              {!isSceneView(view.id) && !view.onClose && !view.alwaysPinned && (
                <button
                  aria-label={
                    pinned
                      ? i18n._({
                          id: 'editor.views.viewBar.unpinLabel',
                          message: 'Unpin {label}',
                          values: { label: viewLabel(view, i18n) },
                        })
                      : i18n._({
                          id: 'editor.views.viewBar.pinLabel',
                          message: 'Pin {label}',
                          values: { label: viewLabel(view, i18n) },
                        })
                  }
                  aria-pressed={pinned}
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-black/6 dark:hover:bg-white/10',
                    pinned ? 'text-foreground' : 'text-muted-foreground/60',
                  )}
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    setViewPinned(view.id, !pinned)
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  title={
                    pinned
                      ? i18n._({
                          id: 'editor.views.viewBar.unpinFromTheViewBar',
                          message: 'Unpin from the view bar',
                        })
                      : i18n._({
                          id: 'editor.views.viewBar.pinToTheViewBar',
                          message: 'Pin to the view bar',
                        })
                  }
                  type="button"
                >
                  {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                </button>
              )}
            </DropdownMenuItem>
          )
        })}
        {canBrowse && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2.5"
              onSelect={() => setPaneView(pane, PLUGINS_VIEW_ID)}
            >
              <img alt="" className="h-4 w-4 object-contain" src="/icons/plugins.webp" />
              <span>
                {i18n._({ id: 'editor.views.viewBar.browsePlugins', message: 'Browse plugins' })}
              </span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
