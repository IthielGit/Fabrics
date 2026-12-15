import type { EditorI18n, ToolHint } from '@fabrics/core'
import { toolHintChipLabel, toolHintDescriptor } from '@fabrics/editor'
import { describe, expect, test } from 'vitest'
import { builtinEditContributions } from '../builtin-edit-contributions'
import { definitionMessages } from './definition-messages'

// Les aides des outils (lignes, pastilles et leurs infobulles) restent en anglais dans les
// définitions et sont traduites à l'affichage par un identifiant tiré du texte anglais
// (packages/editor/src/i18n/node-messages.ts). Un texte changé ou ajouté sans son identifiant
// dans `definition-messages.ts` (donc dans fr.po) s'afficherait en anglais (M24 quater, lot B).

// Rend l'identifiant au lieu du texte traduit.
const idOnly = { _: (descriptor: { id: string }) => descriptor.id } as unknown as EditorI18n

function hintTexts(hints: readonly ToolHint[]): Array<{ id: string; text: string }> {
  return hints.flatMap((hint) => [
    { id: toolHintDescriptor(hint.label).id, text: hint.label },
    ...Object.entries(hint.chip?.labels ?? {}).map(([value, label]) => ({
      id: toolHintChipLabel(value, label, idOnly),
      text: label,
    })),
    ...(hint.chip?.tooltip
      ? [{ id: toolHintDescriptor(hint.chip.tooltip).id, text: hint.chip.tooltip }]
      : []),
  ])
}

describe('aides des outils intégrés', () => {
  test('chaque texte affiché a son identifiant traduit', () => {
    const known = new Set(definitionMessages.map((message) => message.id))
    const missing: string[] = []
    for (const [kind, contribution] of Object.entries(builtinEditContributions)) {
      const { toolHints = [], affordanceHints = {} } = contribution as {
        toolHints?: ToolHint[]
        affordanceHints?: Record<string, ToolHint[]>
      }
      for (const hints of [toolHints, ...Object.values(affordanceHints)])
        for (const { id, text } of hintTexts(hints))
          if (!known.has(id)) missing.push(`${kind} : ${text}`)
    }
    expect(missing).toEqual([])
  })
})
