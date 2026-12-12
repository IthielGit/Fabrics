import { describe, expect, test } from 'vitest'
import { CATALOG_ITEMS } from '../components/ui/item-catalog/catalog-items'
import { filterCatalogItems } from './catalog-panel-model'
import { catalogItemLabel, editableItemName, itemDisplayName } from './catalog-item-label'

// A French scope as the app gives it: only the ids it knows are translated.
const FRENCH: Record<string, string> = {
  'editor.catalog.items.tv-stand': 'Meuble TV',
  'editor.catalog.items.sofa': 'Canapé',
}
const i18n = {
  _: ((descriptor: { id: string; message?: string }) =>
    FRENCH[descriptor.id] ?? descriptor.message ?? descriptor.id) as never,
}
const tvStand = CATALOG_ITEMS.find((item) => item.id === 'tv-stand')!

describe('catalog names in the user’s language', () => {
  test('a built-in catalog item shows its translated name; others keep theirs', () => {
    expect(catalogItemLabel(tvStand, i18n)).toBe('Meuble TV')
    expect(catalogItemLabel({ id: 'community-lamp', name: 'My lamp' }, i18n)).toBe('My lamp')
    expect(catalogItemLabel(null, i18n)).toBe('')
  })

  test('a placed item: the name given by the user, else the translated catalog name', () => {
    // Placed before the translation: the stored English catalog name reads as not renamed.
    expect(itemDisplayName({ name: 'TV Stand', asset: tvStand }, i18n)).toBe('Meuble TV')
    expect(itemDisplayName({ name: '', asset: tvStand }, i18n)).toBe('Meuble TV')
    expect(itemDisplayName({ name: 'Meuble du salon', asset: tvStand }, i18n)).toBe('Meuble du salon')
    expect(editableItemName('TV Stand', tvStand)).toBeUndefined()
    expect(editableItemName('Meuble du salon', tvStand)).toBe('Meuble du salon')
  })

  test('the search finds an item by its French or English name', () => {
    const label = (item: (typeof CATALOG_ITEMS)[number]) => catalogItemLabel(item, i18n)
    const ids = (search: string) => filterCatalogItems({ search, label }).map((item) => item.id)
    expect(ids('canapé')).toContain('sofa')
    expect(ids('sofa')).toContain('sofa')
  })

  test('every built-in catalog item has a French name in the catalogue', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const po = readFileSync(resolve(import.meta.dirname, '../../../../src/locales/fr.po'), 'utf8')
    const missing = CATALOG_ITEMS.filter((item) => !po.includes(`msgid "editor.catalog.items.${item.id}"`))
    expect(missing.map((item) => item.id)).toEqual([])
  })
})
