import {
  type EditorI18n,
  MATERIAL_CATALOG,
  type MaterialCatalogItem,
  type MaterialCategory,
  type MaterialSource,
} from '@fabrics/core'

/**
 * Noms de la bibliothèque de matériaux dans la langue de l'utilisateur (M24 quater B4, UX-09).
 * La bibliothèque garde ses noms anglais : ce sont des données (recherche de l'assistant, matériaux
 * déjà enregistrés dans les scènes) ; seul l'affichage les traduit. Les matériaux de la communauté,
 * de l'utilisateur ou de son espace de travail gardent le nom qu'on leur a donné.
 */
const BUILT_IN_IDS = new Set(MATERIAL_CATALOG.map((item) => item.id))

type Translator = Pick<EditorI18n, '_'>

/** Nom affiché d'un matériau de la bibliothèque (`editor.materialLibrary.items.<id>`). */
export function materialItemLabel(
  item: Pick<MaterialCatalogItem, 'id' | 'label' | 'source'>,
  i18n: Translator,
): string {
  if ((item.source ?? 'fabrics') !== 'fabrics' || !BUILT_IN_IDS.has(item.id)) return item.label
  return i18n._({ id: `editor.materialLibrary.items.${item.id}`, message: item.label })
}

/** Nom affiché d'une catégorie de la bibliothèque (`editor.materialLibrary.categories.<catégorie>`). */
export function materialCategoryLabel(category: MaterialCategory, i18n: Translator): string {
  return i18n._({
    id: `editor.materialLibrary.categories.${category}`,
    message: category.charAt(0).toUpperCase() + category.slice(1),
  })
}

/** Nom affiché d'une origine de matériaux (Fabrics, les miens, espace de travail, communauté). */
export function materialSourceLabel(source: MaterialSource, fallback: string, i18n: Translator) {
  return i18n._({ id: `editor.materialLibrary.sources.${source}`, message: fallback })
}
