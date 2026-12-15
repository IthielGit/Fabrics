import { create } from 'zustand'

/**
 * Aide des commandes de la vue (M24 quater B5, UX-11) : cachée par défaut derrière un bouton « ? »,
 * une seule fois même en vue scindée 2D / 3D. Ouverte ou fermée, et la place où l'utilisateur l'a
 * glissée, sont gardées d'une session à l'autre (sa propre clé, lue au chargement du module comme
 * `inspector-expanded.ts` : les préférences de l'éditeur se réhydratent trop tard).
 *
 * La position est celle du coin haut-gauche du panneau, en fraction (0 à 1) de la zone des vues :
 * elle reste valable quand la fenêtre change de taille (le panneau la borne alors à la zone en CSS).
 * `null` : la place par défaut, au-dessus du bouton « ? ».
 */
export const CONTROLS_HELP_STORAGE_KEY = 'fabrics-editor:controls-help:v1'

export type ControlsHelpPosition = { x: number; y: number }

export type ControlsHelpPrefs = {
  open: boolean
  position: ControlsHelpPosition | null
}

export const DEFAULT_CONTROLS_HELP_PREFS: ControlsHelpPrefs = { open: false, position: null }

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

const isFraction = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Lit les préférences enregistrées ; toute valeur absente ou abîmée retombe sur « fermée, place par défaut ». */
export function parseControlsHelpPrefs(raw: string | null | undefined): ControlsHelpPrefs {
  if (!raw) return DEFAULT_CONTROLS_HELP_PREFS
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return DEFAULT_CONTROLS_HELP_PREFS
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_CONTROLS_HELP_PREFS
  const record = data as Record<string, unknown>
  const open = record.open === true
  const position = record.position
  if (typeof position !== 'object' || position === null) return { open, position: null }
  const { x, y } = position as Record<string, unknown>
  if (!isFraction(x) || !isFraction(y)) return { open, position: null }
  return { open, position: { x: clamp01(x), y: clamp01(y) } }
}

export function serializeControlsHelpPrefs(prefs: ControlsHelpPrefs): string {
  return JSON.stringify(prefs)
}

/**
 * Position en fraction de la zone pour un coin haut-gauche en pixels, bornée pour que le panneau
 * reste entièrement dans la zone (collé au bord haut-gauche s'il est plus grand qu'elle).
 */
export function controlsHelpPositionFromPixels(
  left: number,
  top: number,
  area: { width: number; height: number },
  panel: { width: number; height: number },
): ControlsHelpPosition {
  const maxLeft = Math.max(0, area.width - panel.width)
  const maxTop = Math.max(0, area.height - panel.height)
  const x = area.width > 0 ? Math.min(maxLeft, Math.max(0, left)) / area.width : 0
  const y = area.height > 0 ? Math.min(maxTop, Math.max(0, top)) / area.height : 0
  return { x, y }
}

function readPrefs(): ControlsHelpPrefs {
  try {
    return parseControlsHelpPrefs(globalThis.localStorage?.getItem(CONTROLS_HELP_STORAGE_KEY))
  } catch {
    return DEFAULT_CONTROLS_HELP_PREFS
  }
}

function writePrefs(prefs: ControlsHelpPrefs) {
  try {
    globalThis.localStorage?.setItem(CONTROLS_HELP_STORAGE_KEY, serializeControlsHelpPrefs(prefs))
  } catch {
    // Pas gardé cette fois ; l'aide suit quand même le choix jusqu'au rechargement.
  }
}

export const useControlsHelp = create<
  ControlsHelpPrefs & {
    setOpen: (open: boolean) => void
    setPosition: (position: ControlsHelpPosition | null) => void
  }
>((set, get) => ({
  ...readPrefs(),
  setOpen: (open) => {
    writePrefs({ open, position: get().position })
    set({ open })
  },
  setPosition: (position) => {
    writePrefs({ open: get().open, position })
    set({ position })
  },
}))
