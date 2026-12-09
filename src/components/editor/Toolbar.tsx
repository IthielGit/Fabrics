import clsx from 'clsx'
import { Circle, CircleHelp, ImagePlus, MousePointer2, Slash, Square, Type, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ACCEPTED_IMAGE_TYPES } from '../../features/documents/images'
import { t } from '../../i18n/t'
import { useEditorStore, type EditorTool } from '../../stores/editorStore'
import { useHelpStore } from '../../stores/helpStore'
import { importImageFiles } from './importImages'

/** Une entrée d'un groupe : un outil, ou une action immédiate (importer une image). */
type ToolEntry =
  | { kind: 'tool'; id: EditorTool; icon: LucideIcon; label: string; short?: string; shortcut?: string }
  | { kind: 'action'; id: 'image'; icon: LucideIcon; label: string; short?: string; shortcut?: string }

interface ToolGroup {
  id: string
  label: string
  entries: ToolEntry[]
}

const tool = (
  id: EditorTool,
  icon: LucideIcon,
  label: string,
  shortcut?: string,
  short?: string,
): ToolEntry => ({
  kind: 'tool',
  id,
  icon,
  label,
  short,
  shortcut,
})

/**
 * Familles d'outils, de la plus utilisée à la moins utilisée. Chaque famille n'occupe qu'un bouton
 * (le dernier outil choisi) ; la flèche ouvre la liste complète de la famille.
 */
function toolGroups(): ToolGroup[] {
  return [
    { id: 'select', label: t('tools.groups.select'), entries: [tool('select', MousePointer2, t('tools.select'), 'V')] },
    {
      id: 'draw',
      label: t('tools.groups.draw'),
      entries: [
        tool('text', Type, t('tools.text'), 'T'),
        tool('rect', Square, t('tools.rect'), 'R'),
        tool('ellipse', Circle, t('tools.ellipse'), 'O'),
        tool('line', Slash, t('tools.line'), 'L'),
      ],
    },
    {
      id: 'image',
      label: t('tools.groups.image'),
      entries: [{ kind: 'action', id: 'image', icon: ImagePlus, label: t('tools.image'), short: t('tools.short.image') }],
    },
  ]
}

const withShortcut = (entry: ToolEntry) =>
  entry.shortcut ? `${entry.label} (${entry.shortcut})` : entry.label

/**
 * Rail d'outils de l'éditeur Visuel, collé au bord gauche du canevas (M15 bis, lot B), rangé par familles :
 * Sélection, Dessin, Image. Les plans ont leurs outils dans leur éditeur 2D (M24 bis, U6).
 */
export default function Toolbar() {
  const activeTool = useEditorStore((state) => state.activeTool)
  const setTool = useEditorStore((state) => state.setTool)
  const openHelp = useHelpStore((state) => state.setOpen)
  const fileInput = useRef<HTMLInputElement>(null)
  const navRef = useRef<HTMLElement>(null)
  // Dernière entrée choisie dans chaque famille : c'est elle que montre le bouton de la famille.
  const [lastByGroup, setLastByGroup] = useState<Record<string, string>>({})
  const [openGroup, setOpenGroup] = useState<string | null>(null)

  // La liste d'une famille se ferme au clic ailleurs ou avec Échap.
  useEffect(() => {
    if (!openGroup) return
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpenGroup(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenGroup(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [openGroup])

  const groups = toolGroups()

  const run = (group: ToolGroup, entry: ToolEntry) => {
    setLastByGroup((previous) => ({ ...previous, [group.id]: entry.id }))
    setOpenGroup(null)
    if (entry.kind === 'action') fileInput.current?.click()
    else setTool(entry.id)
  }

  /** Entrée montrée par le bouton d'une famille : l'outil actif s'il en fait partie, sinon la dernière choisie. */
  const shownEntry = (group: ToolGroup): ToolEntry =>
    group.entries.find((entry) => entry.kind === 'tool' && entry.id === activeTool) ??
    group.entries.find((entry) => entry.id === lastByGroup[group.id]) ??
    group.entries[0]

  return (
    <nav
      ref={navRef}
      aria-label={t('tools.label')}
      className="relative z-20 flex w-16 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-2"
    >
      {groups.map((group, index) => {
        const entry = shownEntry(group)
        const Icon = entry.icon
        const active = group.entries.some((e) => e.kind === 'tool' && e.id === activeTool)
        const several = group.entries.length > 1
        const open = openGroup === group.id
        return (
          <div key={group.id} className="flex flex-col items-center">
            {/* Séparateur entre la sélection et les familles d'outils. */}
            {index === 1 && <hr className="mb-1 w-10 border-slate-200" />}
            <div className="relative">
            <button
              type="button"
              title={[withShortcut(entry), t(`tools.explain.${entry.id}`), several ? t('tools.moreInGroup', { group: group.label }) : null]
                .filter(Boolean)
                .join(' · ')}
              aria-label={entry.label}
              aria-pressed={entry.kind === 'tool' ? activeTool === entry.id : undefined}
              onClick={() => {
                // Un second clic sur l'outil déjà actif ouvre la liste de sa famille.
                if (several && entry.kind === 'tool' && activeTool === entry.id) setOpenGroup(open ? null : group.id)
                else run(group, entry)
              }}
              onContextMenu={(event) => {
                if (!several) return
                event.preventDefault()
                setOpenGroup(open ? null : group.id)
              }}
              className={clsx(
                'flex w-14 flex-col items-center gap-1 rounded-lg px-0.5 pb-1.5 pt-2 pointer-coarse:py-2.5',
                'text-[10.5px] font-medium leading-tight transition-colors duration-150 ease-out',
                active ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-100',
              )}
            >
              <Icon size={20} className="shrink-0" aria-hidden="true" />
              <span className="w-full truncate text-center">{entry.short ?? entry.label}</span>
            </button>
            {/* Petit coin : la famille contient d'autres outils (clic, ou clic droit sur l'outil). */}
            {several && (
              <button
                type="button"
                title={t('tools.moreInGroup', { group: group.label })}
                aria-label={t('tools.moreInGroup', { group: group.label })}
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => setOpenGroup(open ? null : group.id)}
                className={clsx(
                  'absolute right-0.5 top-1.5 flex size-5 items-end justify-end rounded p-[3px] pointer-coarse:size-7',
                  active ? 'text-indigo-200 hover:bg-indigo-500' : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className="block size-0 border-b-[5px] border-l-[5px] border-b-current border-l-transparent"
                />
              </button>
            )}
            {open && (
              <div
                role="menu"
                aria-label={group.label}
                className="absolute left-full top-0 z-30 ml-2 w-64 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
              >
                <p className="px-2 pb-1 pt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {group.label}
                </p>
                {group.entries.map((item) => {
                  const ItemIcon = item.icon
                  const selected = item.kind === 'tool' && item.id === activeTool
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => run(group, item)}
                      className={clsx(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 pointer-coarse:py-3 text-left text-sm',
                        selected ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100',
                      )}
                    >
                      <ItemIcon size={16} className="shrink-0" aria-hidden="true" />
                      <span className="flex-1">
                        {item.label}
                        {t(`tools.explain.${item.id}`) && (
                          <span className="block text-xs font-normal text-slate-500">{t(`tools.explain.${item.id}`)}</span>
                        )}
                      </span>
                      {item.shortcut && (
                        <kbd className="rounded border border-slate-200 px-1 text-xs text-slate-600">
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
            </div>
          </div>
        )
      })}
      {/* Aide (raccourcis clavier) en bas du rail. */}
      <button
        type="button"
        onClick={() => openHelp(true)}
        title={`${t('shortcuts.open')} (?)`}
        aria-label={t('shortcuts.open')}
        className="mt-auto rounded-lg p-2 pointer-coarse:p-3 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        <CircleHelp size={20} aria-hidden="true" />
      </button>
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        onChange={(event) => {
          void importImageFiles(Array.from(event.target.files ?? []))
          event.target.value = '' // permet de choisir deux fois le même fichier
        }}
      />
    </nav>
  )
}
