import {
  DESIGN_SHIFT_KEY_COMMANDS,
  DESIGN_SINGLE_KEY_COMMANDS,
  MODIFIER_COMMANDS,
  MODIFIER_SHIFT_COMMANDS,
  SPECIAL_KEY_COMMANDS,
  type DesignShortcut,
} from '@fabrics/core/shortcuts'

export type ShortcutAction = DesignShortcut

export interface KeyInput {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/**
 * Traduit une frappe en action de l'éditeur des Visuels. Les touches viennent de la table unique des
 * raccourcis (`@fabrics/core/shortcuts`, M24 bis U6 C9), partagée avec l'éditeur du plan.
 */
export function resolveShortcut(input: KeyInput): ShortcutAction | null {
  const key = input.key.toLowerCase()
  if (input.altKey) return null
  if (input.ctrlKey || input.metaKey) {
    return (input.shiftKey ? MODIFIER_SHIFT_COMMANDS[key] : MODIFIER_COMMANDS[key]) ?? null
  }
  const special = SPECIAL_KEY_COMMANDS[key]
  if (special) return special
  return (input.shiftKey ? DESIGN_SHIFT_KEY_COMMANDS[key] : DESIGN_SINGLE_KEY_COMMANDS[key]) ?? null
}
