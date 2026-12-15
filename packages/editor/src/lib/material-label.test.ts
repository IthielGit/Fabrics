import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { MATERIAL_CATALOG, MATERIAL_CATEGORIES } from '@fabrics/core'
import { describe, expect, test } from 'vitest'
import { materialCategoryLabel, materialItemLabel, materialSourceLabel } from './material-label'

// Une langue française telle que l'application la donne : seuls les identifiants connus sont traduits.
const FRENCH: Record<string, string> = {
  'editor.materialLibrary.items.preset-white': 'Blanc',
  'editor.materialLibrary.categories.colors': 'Couleurs',
  'editor.materialLibrary.sources.community': 'Communauté',
}
const i18n = {
  _: ((descriptor: { id: string; message?: string }) =>
    FRENCH[descriptor.id] ?? descriptor.message ?? descriptor.id) as never,
}

describe('panneau Peinture en français (M24 quater B4, UX-09)', () => {
  test('un matériau de la bibliothèque s’affiche traduit ; son nom enregistré ne change pas', () => {
    const white = MATERIAL_CATALOG.find((item) => item.id === 'preset-white')!
    expect(materialItemLabel(white, i18n)).toBe('Blanc')
    expect(white.label).toBe('White')
    expect(materialCategoryLabel('colors', i18n)).toBe('Couleurs')
    expect(materialSourceLabel('community', 'Community', i18n)).toBe('Communauté')
  })

  test('un matériau de la communauté ou de l’utilisateur garde le nom qu’on lui a donné', () => {
    expect(materialItemLabel({ id: 'preset-white', label: 'Mon blanc', source: 'mine' }, i18n)).toBe(
      'Mon blanc',
    )
    expect(materialItemLabel({ id: 'community-x', label: 'Chaux', source: 'community' }, i18n)).toBe(
      'Chaux',
    )
  })

  test('chaque matériau, catégorie et origine de la bibliothèque a son nom dans le catalogue', () => {
    const po = readFileSync(resolve(import.meta.dirname, '../../../../src/locales/fr.po'), 'utf8')
    const ids = [
      ...MATERIAL_CATALOG.map((item) => `editor.materialLibrary.items.${item.id}`),
      ...MATERIAL_CATEGORIES.map((category) => `editor.materialLibrary.categories.${category}`),
      ...['fabrics', 'mine', 'workspace', 'community'].map(
        (source) => `editor.materialLibrary.sources.${source}`,
      ),
    ]
    expect(ids.filter((id) => !po.includes(`msgid "${id}"`))).toEqual([])
  })
})
