import type { EditorI18n } from '@fabrics/core'
import { CATALOG_ITEMS } from '../components/ui/item-catalog/catalog-items'

/** Built-in catalog ids: only these have a translated name (`editor.catalog.items.<id>`). */
const BUILT_IN_IDS = new Set(CATALOG_ITEMS.map((item) => item.id))

/**
 * Display name of a catalog asset in the user's language. The stored `name`
 * stays English (plan symbols and the assistant's search read it); community
 * and user assets keep the name they were given.
 */
export function catalogItemLabel(
  asset: { id?: string; name?: string } | null | undefined,
  i18n: Pick<EditorI18n, '_'>,
): string {
  const name = asset?.name ?? ''
  if (!asset?.id || !BUILT_IN_IDS.has(asset.id)) return name
  return i18n._({ id: `editor.catalog.items.${asset.id}`, message: name })
}

/**
 * Name shown for a placed item: the name the user gave it, or the catalog
 * name in the user's language. An item placed before the names were
 * translated stored the English catalog name: it reads as not renamed.
 */
export function itemDisplayName(
  node: { name?: string; asset?: { id?: string; name?: string } | null },
  i18n: Pick<EditorI18n, '_'>,
): string {
  const stored = node.name?.trim()
  if (stored && stored !== node.asset?.name) return stored
  return catalogItemLabel(node.asset, i18n)
}

/** The part of an item's stored name the user edits: an untouched catalog name edits as empty. */
export function editableItemName(
  stored: string | undefined,
  asset: { name?: string } | null | undefined,
): string | undefined {
  return stored && stored !== asset?.name ? stored : undefined
}
